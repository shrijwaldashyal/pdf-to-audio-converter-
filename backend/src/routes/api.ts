import { Router } from 'express';
import multer from 'multer';
const pdfParse = require('pdf-parse');
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { saveFile, getFilesByUser, deleteFileById } from '../store/fileStore';

const langCodeMap: Record<string, string> = {
  'English': 'en',
  'Hindi': 'hi',
  'Kannada': 'kn'
};

const execAsync = promisify(exec);

const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const router = Router();

// Setup multer for local file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});
const upload = multer({ storage });

router.post('/upload', authenticateToken, upload.single('pdf'), async (req: AuthRequest, res: any) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const dataBuffer = fs.readFileSync(req.file.path);
    const data = await pdfParse(dataBuffer);
    const extractedText = data.text;
    console.log(`Extracted text from PDF: ${extractedText.length} characters`);
    
    // Save minimal preview
    const preview = extractedText.substring(0, 500);

    res.json({
      message: 'PDF uploaded and parsed successfully',
      textPreview: preview,
      fullText: extractedText,
      fileName: req.file.filename,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to parse PDF' });
  }
});

router.post('/convert', authenticateToken, async (req: AuthRequest, res: any) => {
  try {
    const { text, fileName, language, voice } = req.body;
    
    if (!text || !fileName || !language) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const langCode = langCodeMap[language] || 'en';
    const audioFileName = `audio-${Date.now()}.mp3`;
    const audioPath = path.join(uploadsDir, audioFileName);

    try {
      console.log(`Generating audio for ${language} (${langCode}) using Google Translate TTS...`);
      
      // Limit text length for TTS (Google TTS works best with chunks)
      const textChunk = text.substring(0, 200);
      
      // Use Google Translate TTS API - works for all languages
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(textChunk)}&tl=${langCode}`;
      
      const response = await axios.get(ttsUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        responseType: 'arraybuffer',
        timeout: 10000
      });

      // Save audio file
      fs.writeFileSync(audioPath, response.data);

      // Verify file was created and has content
      const stats = fs.statSync(audioPath);
      if (stats.size === 0) {
        throw new Error('Audio file is empty');
      }

      console.log(`Audio generated successfully for ${language}: ${stats.size} bytes`);

    } catch (ttsError: any) {
      console.error('TTS Error:', ttsError.message);
      return res.status(500).json({ error: `Failed to generate audio for ${language}. Please try again.` });
    }

    // Save to persistent JSON store
    const newFile = saveFile({
      userId: req.user?.userId || '',
      pdfName: fileName,
      audioUrl: `/uploads/${audioFileName}`,
      language,
      voice: voice || 'MALE',
      textPreview: text.substring(0, 100),
    });

    res.json({
      message: 'Audio converted successfully',
      audioUrl: newFile.audioUrl,
      file: newFile,
    });

  } catch (error) {
    console.error('Convert error:', error);
    res.status(500).json({ error: 'Failed to convert text to audio' });
  }
});

router.get('/history', authenticateToken, async (req: AuthRequest, res: any) => {
  try {
    const files = getFilesByUser(req.user?.userId || '');
    res.json(files);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

router.delete('/file/:id', authenticateToken, async (req: AuthRequest, res: any) => {
  try {
    const file = deleteFileById(String(req.params.id), req.user?.userId || '');
    if (!file) return res.status(404).json({ error: 'File not found' });
    res.json({ message: 'File deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

router.post('/summarize', authenticateToken, async (req: AuthRequest, res: any) => {
  try {
    const { text, language } = req.body;
    if (!text || !language) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // Simple summary: take first 500 characters
    const cleanText = text.replace(/\s+/g, ' ').trim();
    let mockSummary = cleanText.substring(0, 500);
    
    if (cleanText.length > 500) {
      mockSummary += '...';
    }

    const disclaimer = `\n\n[Note: This is a simulated summary. To generate real AI summaries, connect a service like Google Gemini or OpenAI.]`;
    
    res.json({
      message: 'Summary generated successfully',
      summary: mockSummary + disclaimer,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to summarize text' });
  }
});

router.post('/translate', authenticateToken, async (req: AuthRequest, res: any) => {
  try {
    const { text, language } = req.body;
    if (!text || !language) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const langCode = langCodeMap[language] || 'en';
    
    let translatedText = '';
    try {
      console.log(`Translating text to ${language} using Python...`);
      const tempIn = path.join(uploadsDir, `direct-in-${Date.now()}.txt`);
      const tempOut = path.join(uploadsDir, `direct-out-${Date.now()}.txt`);
      fs.writeFileSync(tempIn, text, 'utf-8');
      
      try {
        const scriptPath = path.join(__dirname, '../../translate_text.py');
        await execAsync(`python "${scriptPath}" ${langCode} "${tempIn}" "${tempOut}"`);
        if (fs.existsSync(tempOut)) {
          translatedText = fs.readFileSync(tempOut, 'utf-8');
        }
      } finally {
        if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn);
        if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
      }
      console.log('Translation completed via Python.');
    } catch (err: any) {
      console.error('Translation failed:', err.message);
      const errorMsg = err.stderr || err.message;
      return res.status(500).json({ error: `Translation failed: ${errorMsg}` });
    }

    res.json({
      message: 'Text translated successfully',
      translatedText,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to translate text' });
  }
});

// Stream audio file with proper headers to fix browser NotSupportedError
router.get('/audio/:filename', (req: AuthRequest, res: any) => {
  const filename = String(req.params.filename);
  const audioPath = path.join(uploadsDir, filename);
  
  if (!fs.existsSync(audioPath)) {
    return res.status(404).json({ error: 'Audio file not found' });
  }

  const stat = fs.statSync(audioPath);
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  const stream = fs.createReadStream(audioPath);
  stream.pipe(res);
});

export default router;
