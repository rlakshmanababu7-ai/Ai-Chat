// ===================================
// 📦 Import Dependencies
// ===================================
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Load environment variables from .env file
require('dotenv').config();

// ===================================
// 🚀 Initialize Express App
// ===================================
const app = express();
const PORT = process.env.PORT || 3000;

// ===================================
// 📂 Create uploads directory if it doesn't exist
// ===================================
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// ===================================
// ⚙️ Middleware Setup
// ===================================

// Enable CORS so frontend can talk to backend
app.use(cors());

// Parse JSON request bodies
app.use(express.json({ limit: '50mb' }));

// Parse URL-encoded request bodies
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded files statically
app.use('/uploads', express.static(uploadsDir));

// Serve the frontend files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ===================================
// 📸 Multer Configuration for Image Uploads
// ===================================
const storage = multer.diskStorage({
  // Where to save uploaded files
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  // Generate unique filename with timestamp
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// File filter — only allow image types
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, GIF, and WebP images are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

// ===================================
// 🔑 NVIDIA API Configuration
// ===================================
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const AI_MODEL = 'mistralai/mixtral-8x7b-instruct-v0.1';

// ===================================
// 💬 Chat History (in-memory for simplicity)
// ===================================
let conversationHistory = [
  {
    role: 'system',
    content: 'You are a helpful, creative, and knowledgeable AI assistant. Provide clear, concise, and well-structured responses. Use markdown formatting when it helps readability.'
  }
];

// ===================================
// 🛣️ API Routes
// ===================================

/**
 * POST /api/chat
 */
app.post('/api/chat', upload.single('image'), async (req, res) => {
  try {
    // Get the user's message from the request
    const userMessage = req.body.message;

    // Validate that a message was provided
    if (!userMessage || userMessage.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Check if API key is configured
    if (!NVIDIA_API_KEY || NVIDIA_API_KEY === 'your_key_here') {
      return res.status(500).json({
        success: false,
        message: 'NVIDIA API key is not configured. Please set NVIDIA_API_KEY in your .env file.'
      });
    }

    // Build the user message content
    let messageContent;

    if (req.file) {
      // If an image was uploaded, read it and convert to base64
      const imagePath = req.file.path;
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = req.file.mimetype;

      // Use multimodal content format (text + image)
      messageContent = [
        { type: 'text', text: userMessage },
        {
          type: 'image_url',
          image_url: {
            url: `data:${mimeType};base64,${base64Image}`
          }
        }
      ];

      // Clean up the uploaded file after reading
      fs.unlinkSync(imagePath);
    } else {
      // Text-only message
      messageContent = userMessage;
    }

    // Add user message to conversation history
    conversationHistory.push({
      role: 'user',
      content: messageContent
    });

    // Keep conversation history manageable (last 20 messages + system prompt)
    if (conversationHistory.length > 21) {
      conversationHistory = [
        conversationHistory[0], // Keep system prompt
        ...conversationHistory.slice(-20) // Keep last 20 messages
      ];
    }

    // ===================================
    // 🌊 Streaming Response from NVIDIA API
    // ===================================

    // Set headers for Server-Sent Events (SSE) streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.flushHeaders(); // Flush headers immediately to start streaming

    // Prepare the API request body
    const requestBody = {
      model: AI_MODEL,
      messages: conversationHistory,
      temperature: 0.7,
      max_tokens: 1500,
      top_p: 0.9,
      stream: true // Enable streaming for faster response
    };

    // Call NVIDIA API with streaming enabled
    // Create AbortController with 30 second timeout (Mixtral is fast)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${NVIDIA_API_KEY}`
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    }).finally(() => clearTimeout(timeoutId));

    console.log('NVIDIA API Response Status:', response.status);

    // Handle API errors
    if (!response.ok) {
      const errorText = await response.text();
      console.error('NVIDIA API Error:', response.status, errorText);

      // Remove the user message we added since the request failed
      conversationHistory.pop();

      // Send error as SSE event
      res.write(`data: ${JSON.stringify({ error: true, message: `AI API Error: ${response.status} - ${errorText}` })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // Process the streaming response using Web Streams API
    let fullResponse = '';
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          // Process any remaining data in buffer
          if (buffer.trim()) {
            const trimmedLine = buffer.trim();
            if (trimmedLine.startsWith('data: ') && trimmedLine !== 'data: [DONE]') {
              try {
                const jsonStr = trimmedLine.slice(6);
                const parsed = JSON.parse(jsonStr);
                const token = parsed.choices?.[0]?.delta?.content;
                if (token) {
                  fullResponse += token;
                  res.write(`data: ${JSON.stringify({ token })}\n\n`);
                }
              } catch (e) { /* skip */ }
            }
          }

          // Add assistant response to history
          if (fullResponse) {
            conversationHistory.push({
              role: 'assistant',
              content: fullResponse
            });
          }
          res.write('data: [DONE]\n\n');
          res.end();
          break;
        }

        // Decode the chunk and add to buffer
        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE lines from the buffer
        const lines = buffer.split('\n');
        // Keep the last potentially incomplete line in the buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();

          // Skip empty lines
          if (!trimmedLine) continue;

          // Check for stream end signal
          if (trimmedLine === 'data: [DONE]') {
            // Add the complete AI response to conversation history
            if (fullResponse) {
              conversationHistory.push({
                role: 'assistant',
                content: fullResponse
              });
            }
            res.write('data: [DONE]\n\n');
            res.end();
            return; // Exit the entire handler
          }

          // Parse the SSE data
          if (trimmedLine.startsWith('data: ')) {
            try {
              const jsonStr = trimmedLine.slice(6); // Remove 'data: ' prefix
              const parsed = JSON.parse(jsonStr);

              // Extract the content token from the response
              const token = parsed.choices?.[0]?.delta?.content;
              if (token) {
                fullResponse += token;
                // Send token to the client immediately
                res.write(`data: ${JSON.stringify({ token })}\n\n`);
                // Flush data immediately for real-time streaming (if available)
                if (res.flush) res.flush();
              }
            } catch (parseError) {
              // Skip malformed JSON lines (common in streaming)
            }
          }
        }
      }
    } catch (streamError) {
      console.error('Stream error:', streamError);
      conversationHistory.pop(); // Remove failed user message
      res.write(`data: ${JSON.stringify({ error: true, message: 'Stream interrupted' })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    }

  } catch (error) {
    console.error('Server Error:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);

    // If headers haven't been sent yet, return JSON error
    if (!res.headersSent) {
      // Handle abort/timeout errors
      if (error.name === 'AbortError' || error.code === 'ABORT_ERR') {
        return res.status(408).json({
          success: false,
          message: 'Request timeout - NVIDIA API took too long to respond. Please try again.'
        });
      }
      return res.status(500).json({
        success: false,
        message: error.message || 'Internal server error'
      });
    }

    // If streaming has started, send error through SSE
    res.write(`data: ${JSON.stringify({ error: true, message: error.message || 'Internal server error' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

/**
 * POST /api/chat/reset
 * Resets the conversation history
 */
app.post('/api/chat/reset', (req, res) => {
  conversationHistory = [
    {
      role: 'system',
      content: 'You are a helpful, creative, and knowledgeable AI assistant. Provide clear, concise, and well-structured responses. Use markdown formatting when it helps readability.'
    }
  ];
  res.json({ success: true, message: 'Conversation reset successfully' });
});

// ===================================
// 🌐 Serve Frontend (catch-all route)
// ===================================
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ===================================
// 🎧 Start the Server
// ===================================
app.listen(PORT, () => {
  console.log(`\n🚀 AI Chat Server is running!`);
  console.log(`📍 Local:    http://localhost:${PORT}`);
  console.log(`🤖 Model:    ${AI_MODEL}`);
  console.log(`🔑 API Key:  ${NVIDIA_API_KEY ? '✅ Configured' : '❌ Not set'}\n`);
});
