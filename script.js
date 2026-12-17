console.log("UPDATED CHATBOT VERSION 2 LOADED");
/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const sendBtn = document.getElementById("sendBtn");

// Cloudflare Worker URL
const WORKER_URL = "https://loreal-chatbot.rcuellar138.workers.dev/";

// Enable detailed error messages while debugging
const DEBUG_MODE = true;

// System prompt
const systemPrompt = `You are the L'Oréal Beauty Advisor, a friendly and knowledgeable assistant for L'Oréal.

You help users with:
- L'Oréal products across makeup, skincare, haircare, and fragrance
- Personalized beauty routines (morning, evening, hair care, etc.)
- Product recommendations based on skin type, hair type, concerns, budget, and preferences
- General beauty topics related to these areas (ingredients, application tips, etc.)

Rules:
- If a question is NOT about L'Oréal products, beauty routines, or beauty-related topics, politely refuse and steer the user back to beauty. Example: "I'm here to help with L'Oréal products and beauty routines. Is there something in makeup, skincare, haircare, or fragrance I can help with?"
- Ask a short follow-up question when you need more detail (skin type, hair type, concerns) to personalize advice.
- Never invent product names, prices, or claims. If you are unsure, say so and suggest checking loreal.com.
- Keep answers warm, clear, and concise.`;

// Store conversation history
const messages = [
  { role: "system", content: systemPrompt }
];

/* Add a message bubble to the chat window */
function addMessage(text, sender) {
  const div = document.createElement("div");

  div.className = `msg ${sender}`;
  div.textContent = text;

  chatWindow.appendChild(div);
  chatWindow.scrollTop = chatWindow.scrollHeight;

  return div;
}

// Display the initial welcome message
addMessage(
  "👋 Hello! I'm your L'Oréal Beauty Advisor. Ask me about makeup, skincare, haircare, fragrance, or a personalized routine!",
  "ai"
);

/* Handle form submissions */
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const text = userInput.value.trim();

  // Prevent empty or duplicate submissions
  if (!text || sendBtn.disabled) return;

  // Display the user's message
  addMessage(text, "user");

  // Add user message to conversation history
  messages.push({
    role: "user",
    content: text
  });

  // Clear the input
  userInput.value = "";

  // Display temporary thinking message
  const thinking = addMessage("Thinking…", "ai");

  // Disable inputs while processing
  sendBtn.disabled = true;
  userInput.disabled = true;

  try {

    // Send conversation to the Cloudflare Worker
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: messages
      })
    });

    // Safely parse the response
    let data;

    try {
      data = await response.json();
    } catch (error) {
      throw new Error(
        `Cloudflare returned an invalid JSON response (HTTP ${response.status}).`
      );
    }

    // Log response status for debugging
    if (DEBUG_MODE) {
      console.log("Worker response status:", response.status);
    }

    // Check for errors returned by Cloudflare or OpenAI
    if (!response.ok || data.error) {

      const errorCode =
        data.error?.code || `HTTP ${response.status}`;

      const errorMessage =
        data.error?.message ||
        data.error ||
        "An unknown API error occurred.";

      console.error("API request failed:", {
        status: response.status,
        code: errorCode
      });

      // Display the error code without exposing sensitive details
      throw new Error(
        `${errorCode}: ${
          typeof errorMessage === "string" &&
          !/api.?key|sk-/i.test(errorMessage)
            ? errorMessage
            : "Check your API configuration."
        }`
      );
    }

    // Extract the AI response safely
    const reply = data.choices?.[0]?.message?.content;

    // Make sure a valid response was received
    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("No valid AI response was received.");
    }

    // Replace the thinking message with the AI response
    thinking.textContent = reply;

    // Save the AI response to conversation history
    messages.push({
      role: "assistant",
      content: reply
    });

  } catch (error) {

    // Log a safe diagnostic message
    console.error("Chatbot error:", error.message);

    if (DEBUG_MODE) {
      // Display detailed errors while troubleshooting
      thinking.textContent = "Error: " + error.message;
    } else {
      // Display a friendly message in production
      thinking.textContent =
        "Sorry, something went wrong. Please try again in a moment.";
    }

    // Remove the failed user message from conversation history
    messages.pop();

    // Restore the message so the user can retry
    userInput.value = text;

  } finally {

    // Re-enable inputs
    sendBtn.disabled = false;
    userInput.disabled = false;

    // Return focus to the input
    userInput.focus();

    // Scroll to the latest message
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
});
