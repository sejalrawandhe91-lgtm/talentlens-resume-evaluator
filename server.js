const express = require('express');
const multer = require('multer');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const {
  extractRoleSnapshot,
  evaluateResumeDeterministic,
  evaluateWithOpenAI
} = require('./evaluator');

const app = express();
const PORT = process.env.PORT || 3000;

// In-memory upload storage (private session — nothing persisted to disk)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 50,
    fileSize: 10 * 1024 * 1024 // 10 MB per file
  }
});

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

async function extractTextFromFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === '.pdf') {
    const data = await pdfParse(file.buffer);
    return (data.text || '').trim();
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return (result.value || '').trim();
  }

  if (ext === '.txt' || ext === '.md') {
    return file.buffer.toString('utf8').trim();
  }

  throw new Error(`Unsupported file format (${ext || 'unknown'}). Use PDF or DOCX.`);
}

app.post('/api/evaluate', upload.array('resumes', 50), async (req, res) => {
  try {
    const jobDescription = (req.body.jobDescription || '').trim();
    const apiKey = (req.body.apiKey || process.env.OPENAI_API_KEY || '').trim();
    const files = req.files || [];

    if (!jobDescription || jobDescription.length < 20) {
      return res.status(400).json({
        error: 'Please provide a complete job description (at least 20 characters).'
      });
    }

    if (files.length === 0) {
      return res.status(400).json({
        error: 'Please upload at least one PDF or DOCX resume.'
      });
    }

    const roleSnapshot = extractRoleSnapshot(jobDescription);
    const candidates = [];
    const needsReview = [];

    for (const file of files) {
      try {
        const text = await extractTextFromFile(file);
        if (!text || text.length < 40) {
          needsReview.push({
            fileName: file.originalname,
            reason: 'Could not extract enough readable text (file may be empty or a scanned image PDF).'
          });
          continue;
        }

        let result;
        if (apiKey) {
          try {
            result = await evaluateWithOpenAI(text, file.originalname, roleSnapshot, jobDescription, apiKey);
          } catch (llmErr) {
            result = evaluateResumeDeterministic(text, file.originalname, roleSnapshot, jobDescription);
            result.engineNote = `Fallback to local engine (${llmErr.message})`;
          }
        } else {
          result = evaluateResumeDeterministic(text, file.originalname, roleSnapshot, jobDescription);
        }

        candidates.push(result);
      } catch (err) {
        needsReview.push({
          fileName: file.originalname,
          reason: err.message || 'Failed to process file.'
        });
      }
    }

    candidates.sort((a, b) => b.overallScore - a.overallScore);

    const scores = candidates.map(c => c.overallScore);
    const topMatch = scores.length > 0 ? Math.max(...scores) : null;
    const avgMatch = scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
      : null;

    res.json({
      roleSnapshot,
      summary: {
        resumesEvaluated: candidates.length,
        topMatch,
        topCandidate: candidates[0]?.candidateName || null,
        averageMatch: avgMatch,
        needsReview: needsReview.length
      },
      candidates,
      needsReview
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Evaluation failed.' });
  }
});

app.post('/api/evaluate-sample', async (req, res) => {
  try {
    const { jobDescription, samples } = req.body || {};
    if (!jobDescription || !Array.isArray(samples) || samples.length === 0) {
      return res.status(400).json({ error: 'Invalid sample payload.' });
    }

    const roleSnapshot = extractRoleSnapshot(jobDescription);
    const candidates = [];
    const needsReview = [];

    for (const sample of samples) {
      if (!sample.text || sample.text.trim().length < 40) {
        needsReview.push({
          fileName: sample.fileName,
          reason: 'Scanned or unreadable document — manual review required.'
        });
        continue;
      }
      const result = evaluateResumeDeterministic(sample.text, sample.fileName, roleSnapshot, jobDescription);
      candidates.push(result);
    }

    candidates.sort((a, b) => b.overallScore - a.overallScore);
    const scores = candidates.map(c => c.overallScore);

    res.json({
      roleSnapshot,
      summary: {
        resumesEvaluated: candidates.length,
        topMatch: scores.length ? Math.max(...scores) : null,
        topCandidate: candidates[0]?.candidateName || null,
        averageMatch: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        needsReview: needsReview.length
      },
      candidates,
      needsReview
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sample evaluation failed.' });
  }
});

app.listen(PORT, () => {
  console.log(`TalentLens Resume Evaluator running at http://localhost:${PORT}`);
});
