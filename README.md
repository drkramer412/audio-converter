# audio-converter
audio-convertor docker app to convert audio files to m4a
# Audio Converter

## Run locally
npm install
node server.js

## Docker
docker build -t audio-converter .
docker run -p 3000:3000 audio-converter
