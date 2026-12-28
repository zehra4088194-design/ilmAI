/** AI chat normally returns a plain text stream. Never parse an upstream HTML
 * error page as JSON, and never present proxy HTML as a tutor reply. */
export async function requireChatStream(response: Response): Promise<void> {
  const type=(response.headers.get('content-type')||'').toLowerCase();
  if(response.ok && type.includes('text/plain') && response.body)return;
  if(type.includes('application/json')||(!response.ok&&type.includes('text/plain'))){
    const json=await response.json().catch(()=>null);
    const message=json?.error;
    if(typeof message==='string' && message.trim() && message.length<300 && !/[<>]/.test(message))throw new Error(message);
  }
  if(response.status===401||response.status===403)throw new Error('Your session may have expired. Sign in again and retry.');
  if(response.status===429)throw new Error('AI usage limit reached. Please try again later.');
  if(response.status===402)throw new Error('Not enough available AI credits.');
  throw new Error('AI is temporarily unavailable. Please try again shortly.');
}
