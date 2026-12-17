
// Cloudflare Worker: sits between your website and OpenAI
// so your API key stays secret.

export default {
  async fetch(request, env) {

    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json'
    };

    // Handle CORS preflight requests
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    // Handle favicon requests
    if (new URL(request.url).pathname === '/favicon.ico') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    // Handle direct visits to the Worker URL
    if (request.method === 'GET') {
      return new Response(
        JSON.stringify({
          status: 'online',
          message: "L'Oreal Chatbot API is running!"
        }),
        {
          status: 200,
          headers: corsHeaders
        }
      );
    }

    // Reject unsupported request methods
    if (request.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method Not Allowed' }),
        {
          status: 405,
          headers: {
            ...corsHeaders,
            'Allow': 'GET, POST, OPTIONS'
          }
        }
      );
    }

    // Safely parse incoming JSON
    let userInput;

    try {
      userInput = await request.json();
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: 'Invalid or empty JSON request.'
        }),
        {
          status: 400,
          headers: corsHeaders
        }
      );
    }

    // Validate incoming messages
    if (
      !userInput ||
      !Array.isArray(userInput.messages) ||
      userInput.messages.length === 0
    ) {
      return new Response(
        JSON.stringify({
          error: 'A valid messages array is required.'
        }),
        {
          status: 400,
          headers: corsHeaders
        }
      );
    }

    // Retrieve API key from Cloudflare secrets
    const apiKey = env.OPENAI_API_KEY;
    const apiUrl = 'https://api.openai.com/v1/chat/completions';

    // Check that the API key exists
    if (!apiKey) {
      console.error('OPENAI_API_KEY is missing.');

      return new Response(
        JSON.stringify({
          error: 'Server configuration error.'
        }),
        {
          status: 500,
          headers: corsHeaders
        }
      );
    }

    // Prepare OpenAI request
    const requestBody = {
      model: 'gpt-4o',
      messages: userInput.messages,
      max_completion_tokens: 500
    };

    try {

      // Send request to OpenAI
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      const data = await response.json();

      // Log unsuccessful OpenAI requests
      if (!response.ok) {
        console.error('OpenAI API error:', response.status);
      }

      // Return OpenAI response with its actual status
      return new Response(JSON.stringify(data), {
        status: response.status,
        headers: corsHeaders
      });

    } catch (error) {

      console.error('OpenAI request failed:', error.message);

      return new Response(
        JSON.stringify({
          error: 'Unable to process the chatbot request.'
        }),
        {
          status: 502,
          headers: corsHeaders
        }
      );
    }
  }
};
