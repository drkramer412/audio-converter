import express from "express";
import { spawn } from "child_process";
import rateLimit from "express-rate-limit";

const app = express();
app.use(express.json({ limit: "50mb" }));

const API_KEY = process.env.API_KEY;

// API KEY AUTH
app.use((req, res, next) => {
  const key = req.headers["x-api-key"];

  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
});

// RATE LIMIT
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false
});

app.use(limiter);

// HEALTH CHECK
app.get("/", (req, res) => {
  res.send("Audio converter running");
});

app.post("/convert", async (req, res) => {

  let responded = false;

  try {

    let base64 = req.body.audio;

    if (!base64) {
      return res.status(400).json({ error: "No audio provided" });
    }

    if (base64.includes(",")) {
      base64 = base64.split(",")[1];
    }

    // size guard (20MB)
    if (base64.length > 20 * 1024 * 1024 * 1.4) {
      return res.status(413).json({ error: "Audio too large" });
    }

    const inputBuffer = Buffer.from(base64, "base64");

    const ffmpeg = spawn("ffmpeg", [
      "-hide_banner",
      "-loglevel", "error",
      "-i", "pipe:0",
      "-c:a", "aac",
      "-b:a", "128k",
      "-bsf:a", "aac_adtstoasc",
      "-f", "mp4",
      "-movflags", "frag_keyframe+empty_moov",
      "pipe:1"
    ]);

    const timeout = setTimeout(() => {
      ffmpeg.kill("SIGKILL");

      if (!responded) {
        responded = true;
        res.status(500).json({ error: "Conversion timeout" });
      }

    }, 60000);

    let outputChunks = [];
    let errorOutput = "";

    ffmpeg.stdout.on("data", chunk => {
      outputChunks.push(chunk);
    });

    ffmpeg.stderr.on("data", chunk => {
      errorOutput += chunk.toString();
    });

    req.on("close", () => {
      ffmpeg.kill("SIGKILL");
    });

    ffmpeg.on("close", code => {

      clearTimeout(timeout);

      if (responded) return;

      if (code !== 0) {
        responded = true;
        return res.status(500).json({
          error: "FFmpeg failed",
          details: errorOutput
        });
      }

      const outputBuffer = Buffer.concat(outputChunks);
      const outputBase64 = outputBuffer.toString("base64");

      responded = true;

      res.json({
        audio: outputBase64
      });

    });

    ffmpeg.stdin.write(inputBuffer);
    ffmpeg.stdin.end();

  } catch (err) {

    if (!responded) {
      res.status(500).json({ error: err.toString() });
    }

  }

});

app.listen(3000, () => {
  console.log("Audio converter running on port 3000");
});