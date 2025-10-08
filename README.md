# Stack Trace Mapper

A lightweight tool to symbolicate React Native stack traces using `metro-symbolicate`.

## Overview

This tool helps developers make sense of minified React Native stack traces by:
- Downloading source map files from S3
- Running `metro-symbolicate` to convert bundled traces to readable code locations
- Displaying results in an easy-to-use web interface

## Prerequisites

- Node.js (v14 or higher)
- AWS credentials configured (for S3 access)
- `metro-symbolicate` (installed via npm)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure AWS credentials:**

   You can use any of these methods:

   - **Environment variables:**
     ```bash
     export AWS_ACCESS_KEY_ID=your_access_key
     export AWS_SECRET_ACCESS_KEY=your_secret_key
     export AWS_REGION=us-east-1
     ```

   - **AWS Profile:**
     ```bash
     export AWS_PROFILE=your-profile-name
     ```

   - **AWS credentials file:** `~/.aws/credentials`

3. **Start the server:**
   ```bash
   npm start
   ```

4. **Open your browser:**
   Navigate to `http://localhost:3000`

## Usage

1. **Enter S3 Path:** Input the S3 path to your `.map` file
   - Format: `s3://bucket-name/path/to/file.map`
   - Example: `s3://my-bucket/android/app/build/generated/sourcemaps/react/release/index.android.bundle.map`

2. **Upload Stack Trace:** Upload or drag-drop your stack trace `.txt` file

3. **Submit:** Click "Symbolicate Stack Trace"

4. **View Results:** The symbolicated output will appear below with readable file paths and line numbers

5. **Copy Output:** Click "Copy to Clipboard" to copy the results

## How It Works

```
Browser → Upload (S3 path + stack trace file)
   ↓
Server downloads .map file from S3
   ↓
Server runs: npx metro-symbolicate <map-file> < <stacktrace-file>
   ↓
Symbolicated output returned to browser
   ↓
Temp files cleaned up
```

## Example

**Input (minified stack trace):**
```
at .?anon_0_(address at index.android.bundle:1:234589)
at .asyncGeneratorStep(address at index.android.bundle:1:234871)
```

**Output (symbolicated):**
```
at getUserData (src/api/user.js:45:12)
at handleLogin (src/screens/LoginScreen.js:89:5)
```

## Configuration

- **Port:** Set via `PORT` environment variable (default: 3000)
- **Temp Directory:** Files are stored in `temp/` and auto-cleaned after processing

## Troubleshooting

**"Invalid S3 path format" error:**
- Ensure your S3 path starts with `s3://` and includes both bucket and key

**"Access Denied" error:**
- Verify your AWS credentials have S3 read permissions for the specified bucket

**"metro-symbolicate not found" error:**
- Run `npm install` to ensure all dependencies are installed

## Security Notes

- This tool requires AWS credentials with S3 read access
- Uploaded stack trace files are automatically deleted after processing
- Consider running this on a private network or adding authentication for production use
