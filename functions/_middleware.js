export async function onRequest({request,next}) {
 const response=await next();
 const headers=new Headers(response.headers);
 headers.set('Strict-Transport-Security','max-age=31536000');
 headers.set('X-Content-Type-Options','nosniff');
 headers.set('X-Frame-Options','DENY');
 headers.set('X-DNS-Prefetch-Control','off');
 headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 headers.set('Cross-Origin-Opener-Policy','same-origin');
 headers.set('Cross-Origin-Resource-Policy','same-origin');
 headers.set('X-Permitted-Cross-Domain-Policies','none');
 // Apply the same restrictive policy to Pages Function responses as static assets.
 // Inline scripts/styles are retained for compatibility with the current SFV frontend.
 headers.set('Content-Security-Policy',"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; upgrade-insecure-requests");
 if(new URL(request.url).pathname.startsWith('/api/')) headers.set('Cache-Control','no-store');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
