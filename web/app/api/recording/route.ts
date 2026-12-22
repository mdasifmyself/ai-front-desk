// Call recordings are not public: this demo is a shared space, so nobody can play back another visitor's call.
// The owner can still listen inside ElevenLabs.
export async function GET() {
  return new Response("Call recordings are not public", { status: 410 });
}
