const express = require('express');
const multer = require('multer');
const { S3 } = require('aws-sdk');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const app = express();
const upload = multer({ dest: 'temp/' });
const s3 = new S3();

const PORT = process.env.PORT || 3000;

// Ensure temp directory exists
if (!fs.existsSync('temp')) {
  fs.mkdirSync('temp');
}

// Serve static files
app.use(express.static('public'));

// Parse S3 path (s3://bucket/key or s3://bucket/path/to/file.map)
function parseS3Path(s3Path) {
  const match = s3Path.match(/^s3:\/\/([^\/]+)\/(.+)$/);
  if (!match) {
    throw new Error('Invalid S3 path format. Expected: s3://bucket-name/path/to/file.map');
  }
  return {
    Bucket: match[1],
    Key: match[2]
  };
}

// Download file from S3
async function downloadFromS3(s3Path, destPath) {
  const { Bucket, Key } = parseS3Path(s3Path);

  const params = { Bucket, Key };
  const s3Stream = s3.getObject(params).createReadStream();
  const fileStream = fs.createWriteStream(destPath);

  return new Promise((resolve, reject) => {
    s3Stream.pipe(fileStream)
      .on('error', reject)
      .on('close', resolve);
  });
}

// Run metro-symbolicate
function symbolicateStackTrace(mapFilePath, stackTraceFilePath) {
  return new Promise((resolve, reject) => {
    const process = spawn('npx', [
      'metro-symbolicate',
      mapFilePath
    ]);

    // Pipe stack trace file to stdin
    const stackTraceStream = fs.createReadStream(stackTraceFilePath);
    stackTraceStream.pipe(process.stdin);

    let stdout = '';
    let stderr = '';

    process.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    process.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    process.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`metro-symbolicate exited with code ${code}: ${stderr}`));
      } else {
        resolve(stdout);
      }
    });

    process.on('error', (err) => {
      reject(new Error(`Failed to start metro-symbolicate: ${err.message}`));
    });
  });
}

// Main endpoint
app.post('/symbolicate', upload.single('stacktrace'), async (req, res) => {
  const s3Path = req.body.s3Path;
  const stackTraceFile = req.file;

  if (!s3Path) {
    return res.status(400).json({ error: 'S3 path is required' });
  }

  if (!stackTraceFile) {
    return res.status(400).json({ error: 'Stack trace file is required' });
  }

  const mapFilePath = path.join('temp', `map-${Date.now()}.map`);
  const stackTracePath = stackTraceFile.path;

  try {
    // Download .map file from S3
    console.log(`Downloading map file from ${s3Path}...`);
    await downloadFromS3(s3Path, mapFilePath);

    // Run metro-symbolicate
    console.log('Running metro-symbolicate...');
    const result = await symbolicateStackTrace(mapFilePath, stackTracePath);

    // Send result back to client
    res.json({
      success: true,
      symbolicated: result
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      error: error.message || 'Failed to symbolicate stack trace'
    });
  } finally {
    // Cleanup temp files
    try {
      if (fs.existsSync(mapFilePath)) fs.unlinkSync(mapFilePath);
      if (fs.existsSync(stackTracePath)) fs.unlinkSync(stackTracePath);
    } catch (cleanupError) {
      console.error('Cleanup error:', cleanupError);
    }
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Stack Trace Mapper running at http://localhost:${PORT}`);
});
