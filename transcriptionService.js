import WebSocket, { WebSocketServer } from 'ws';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Log environment variables for debugging
console.log('Environment Variables Check:');
console.log('ANTHROPIC_API_KEY exists:', !!process.env.ANTHROPIC_API_KEY);
console.log('ANTHROPIC_API_KEY length:', process.env.ANTHROPIC_API_KEY?.length || 0);

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// Store connected clients
const clients = new Set();

// Function to analyze transcript for action items using Claude
async function analyzeTranscriptForActions(transcriptText) {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY is not set in environment variables');
      return { hasAction: false };
    }

    console.log('Sending transcript to Claude:', transcriptText);
    
    const message = await anthropic.messages.create({
      model: "claude-3-7-sonnet-20250219",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `Analyze the following meeting transcript and identify any clear action items or tasks that were mentioned. If you find any, respond with a JSON object in this format:
            {
              "hasAction": true,
              "actionDescription": "clear description of the action",
              "confidence": "high/medium/low"
            }
            If no clear action is found, respond with:
            {
              "hasAction": false
            }
            Transcript: ${JSON.stringify(transcriptText)}`
        }
      ]
    });

    // Get the text content from the first content block
    const responseText = message.content[0].text;
    console.log('Claude response:', responseText);
    
    // Parse Claude's response (extract JSON object)
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON object found in Claude response');
    }
    const cleanResponse = jsonMatch[0];
    console.log('Extracted JSON:', cleanResponse);
    
    const analysis = JSON.parse(cleanResponse);
    
    if (analysis.hasAction) {
      // Broadcast a special message to frontend clients asking for confirmation
      const confirmationMessage = {
        type: "actionConfirmation",
        action: analysis.actionDescription,
        confidence: analysis.confidence
      };
      broadcastTranscript(JSON.stringify(confirmationMessage));
    }

    return analysis;
  } catch (error) {
    console.error("Error analyzing transcript with Claude:", error);
    console.error("Error details:", {
      message: error.message,
      stack: error.stack,
      apiKey: process.env.ANTHROPIC_API_KEY ? 'present' : 'missing'
    });
    return { hasAction: false };
  }
}

// Placeholder for actual transcription service connection/logic
// This function will be called from rtms.js with the audio data
async function processAudioChunk(audioData) {
  console.log('Processing audio chunk (size:', audioData.length, ')');
  // TODO: Implement actual transcription logic here
  // 1. Send audioData to your chosen real-time transcription service (e.g., Deepgram, AssemblyAI).
  // 2. Receive transcript text back from the service.
  // 3. Broadcast the received transcript text using broadcastTranscript().

  // Example placeholder: Simulate receiving a transcript after a delay
  const simulatedTranscript = `[Transcript for chunk size ${audioData.length}]`;
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate network/processing delay
  broadcastTranscript(simulatedTranscript);
}

// Function to broadcast transcript to all connected frontend clients
function broadcastTranscript(transcriptText) {
  // console.log('Broadcasting transcript:', transcriptText); // Log only if needed, can be verbose
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(transcriptText);
    }
  });
}

// Function to initialize the WebSocket server
// It needs the HTTP server instance from app.js
function initializeTranscriptionWebSocket(httpServer) {
  // Attach WebSocket server to the existing HTTP server
  const wss = new WebSocketServer({ server: httpServer, path: '/transcript-ws' });

  console.log('Transcription WebSocket server initialized on /transcript-ws');

  wss.on('connection', (ws) => {
    console.log('Frontend client connected to transcript WebSocket');
    clients.add(ws);

    ws.on('message', (message) => {
      // Handle messages from client if needed (e.g., start/stop commands)
      console.log('Received message from client:', message.toString());
    });

    ws.on('close', () => {
      console.log('Frontend client disconnected from transcript WebSocket');
      clients.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('Transcript WebSocket error:', error);
      clients.delete(ws); // Remove on error as well
    });
  });

  wss.on('error', (error) => {
    console.error('Transcription WebSocket Server Error:', error);
  });

  console.log('WebSocket server attached to HTTP server.');
}

export default {
  initializeTranscriptionWebSocket,
  processAudioChunk,
  broadcastTranscript,
  analyzeTranscriptForActions, // Export the new function
};
