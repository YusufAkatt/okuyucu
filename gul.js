'use strict';
/* Okuma arkadaşı: gül fidanı (görsel ve animasyon).
   Durumu yalnızca window.okuyucuGul.getState() -> { buyume: 0..1, soluk: 0..1, tasma: 0..sınırsız, dk } verir.
   Çizim (saksı, 6 büyüme aşaması, solgun hal, sarmaşık) tek SVG; aşamalar arası yumuşak çapraz solma,
   sallanma yalnızca CSS transform ile (ağır değil). Harici kütüphane yok. */
(function () {
  const VW = 390, VH = 720, CARD_Y = 150, CARD_H = 230;
  const GX = 112, GS = .58, GB = CARD_Y + CARD_H + 2;   // çizimin saksı merkezi (x), ölçeği, saksı tabanı (y)
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const f = n => Math.round(n * 10) / 10;
  const f2 = n => Math.round(n * 100) / 100;
  const smooth = t => t * t * (3 - 2 * t);
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let XT = 0;                                      // taşma: tam büyüme sonrası sınırsız ek büyüme

  /* ---------- çizim (viewBox 0 0 400 500) ---------- */
  const ART = `<defs><linearGradient id="potBody" x1="115" y1="360" x2="285" y2="465" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#e08a5c"/><stop offset="48%" stop-color="#c8693f"/><stop offset="100%" stop-color="#964624"/></linearGradient><linearGradient id="potRim" x1="105" y1="336" x2="295" y2="364" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#eb9c71"/><stop offset="55%" stop-color="#c8693f"/><stop offset="100%" stop-color="#9c4a27"/></linearGradient><radialGradient id="soilGrad" cx="45%" cy="40%" r="60%"><stop offset="0%" stop-color="#5e4332"/><stop offset="65%" stop-color="#4a3426"/><stop offset="100%" stop-color="#332218"/></radialGradient><linearGradient id="stemGrad" x1="185" y1="150" x2="215" y2="345" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3e8e4f"/><stop offset="55%" stop-color="#2d6a3b"/><stop offset="100%" stop-color="#47412b"/></linearGradient><linearGradient id="leafLight" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6cc27a"/><stop offset="55%" stop-color="#3e8e4f"/><stop offset="100%" stop-color="#2d6a3b"/></linearGradient><linearGradient id="leafDark" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#3e8e4f"/><stop offset="100%" stop-color="#2d6a3b"/></linearGradient><linearGradient id="leafWilt" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#c7b25a"/><stop offset="60%" stop-color="#99873d"/><stop offset="100%" stop-color="#695e2a"/></linearGradient><linearGradient id="roseOuter" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#d6336c"/><stop offset="100%" stop-color="#a61e4d"/></linearGradient><linearGradient id="roseMid" x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stop-color="#ff6b9a"/><stop offset="100%" stop-color="#d6336c"/></linearGradient><radialGradient id="roseHeart" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#ff99bb"/><stop offset="55%" stop-color="#ff6b9a"/><stop offset="100%" stop-color="#d6336c"/></radialGradient><linearGradient id="roseWilt" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#b35977"/><stop offset="100%" stop-color="#782f48"/></linearGradient><radialGradient id="dewGrad" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="45%" stop-color="#ffd1e0" stop-opacity="0.55"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.1"/></radialGradient></defs><g id="saksi"><ellipse class="gshadow" cx="200" cy="468" rx="76" ry="11" fill="#0d0d0f"/><path d="M 118 358 L 282 358 L 266 452 Q 264 466 248 466 L 152 466 Q 136 466 134 452 Z" fill="url(#potBody)"/><path d="M 134 368 L 146 452 Q 147 458 153 458 L 160 458 L 149 368 Z" fill="#f2ad85" opacity="0.26"/><path d="M 118 358 L 282 358 L 280 368 Q 200 374 120 368 Z" fill="#703016" opacity="0.35"/><rect x="106" y="334" width="188" height="28" rx="12" fill="url(#potRim)"/><ellipse cx="200" cy="342" rx="84" ry="13" fill="url(#soilGrad)"/><path d="M 130 344 Q 200 329 270 344 Q 200 353 130 344 Z" fill="#4a3426"/><ellipse cx="168" cy="342" rx="9" ry="2.6" fill="#362419"/><ellipse cx="232" cy="344" rx="11" ry="2.8" fill="#5e4332"/><ellipse cx="196" cy="346" rx="7" ry="2" fill="#362419"/><path d="M 114 349 Q 200 362 286 349 Q 286 361 275 362 L 125 362 Q 114 361 114 349 Z" fill="url(#potRim)"/><path d="M 122 353 Q 158 358 186 357" stroke="#f5b895" stroke-width="2" stroke-linecap="round" opacity="0.4"/></g><g id="asama-1" class="gst"><path d="M 192 343 Q 200 336 208 343" fill="#38251a"/><path d="M 200 342 Q 198 326 201 312" stroke="url(#stemGrad)" stroke-width="3.2" stroke-linecap="round"/><g class="yaprak"><path d="M 201 314 Q 186 306 181 313 Q 186 322 201 316 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 200 315 Q 191 312 185 313" stroke="#9be3a6" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 201 312 Q 214 301 221 307 Q 217 317 201 314 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 202 313 Q 210 308 216 308" stroke="#9be3a6" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g></g><g id="asama-2" class="gst"><path d="M 200 342 C 197 315, 204 285, 198 258" stroke="url(#stemGrad)" stroke-width="4" stroke-linecap="round"/><path d="M 201 298 L 207 294 L 201 292 Z" fill="#4f402d"/><g class="yaprak"><path d="M 199 306 C 186 298, 173 299, 163 292 C 168 304, 177 314, 199 308 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 198 306 Q 181 302 169 296" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 201 294 C 214 285, 227 286, 236 279 C 232 292, 222 301, 201 296 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 202 294 Q 218 289 230 283" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 199 266 C 183 253, 171 255, 160 245 C 165 260, 176 271, 199 268 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 198 266 Q 180 258 167 250" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 198 260 C 211 245, 225 244, 234 235 C 231 250, 219 261, 198 262 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 199 260 Q 215 251 228 241" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g></g><g id="asama-3" class="gst"><path d="M 200 342 C 195 298, 208 245, 199 178" stroke="url(#stemGrad)" stroke-width="4.8" stroke-linecap="round"/><path d="M 200 282 C 186 268, 176 260, 166 248" stroke="url(#stemGrad)" stroke-width="2.6" stroke-linecap="round"/><path d="M 203 246 C 218 232, 228 225, 240 214" stroke="url(#stemGrad)" stroke-width="2.5" stroke-linecap="round"/><path d="M 198 310 L 191 307 L 198 304 Z M 204 266 L 211 262 L 204 259 Z M 200 216 L 193 213 L 200 210 Z" fill="#4f402d"/><g class="yaprak"><path d="M 198 302 C 186 293, 178 296, 170 289 C 164 292, 158 289, 154 287 C 160 300, 170 309, 184 308 C 190 309, 195 306, 198 304 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 197 302 Q 176 297 160 290" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 167 249 C 155 241, 145 243, 134 236 C 140 250, 151 259, 167 251 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 166 249 Q 150 245 140 240" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 176 258 C 170 243, 165 234, 158 224 C 173 227, 183 238, 178 258 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 176 256 Q 170 241 163 230" stroke="#9be3a6" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 203 274 C 217 264, 227 265, 240 257 C 236 271, 225 282, 203 277 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 204 275 Q 221 269 233 262" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 239 215 C 251 205, 261 206, 272 199 C 268 214, 256 223, 239 217 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 240 215 Q 256 210 266 203" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 201 204 C 185 192, 175 194, 162 184 C 167 200, 179 211, 201 207 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 200 205 Q 182 197 169 189" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 199 182 C 209 166, 220 163, 229 154 C 228 170, 217 182, 199 185 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 200 182 Q 214 170 224 160" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g></g><g id="asama-4" class="gst"><path d="M 200 342 C 194 295, 209 235, 200 156" stroke="url(#stemGrad)" stroke-width="5" stroke-linecap="round"/><path d="M 199 276 C 184 262, 174 256, 164 244" stroke="url(#stemGrad)" stroke-width="2.6" stroke-linecap="round"/><path d="M 204 236 C 219 224, 229 218, 240 207" stroke="url(#stemGrad)" stroke-width="2.5" stroke-linecap="round"/><path d="M 197 308 L 190 305 L 197 301 Z M 205 262 L 212 258 L 205 254 Z M 201 205 L 194 202 L 201 198 Z" fill="#4f402d"/><g class="yaprak"><path d="M 198 298 C 183 288, 171 290, 158 282 C 164 297, 177 307, 198 301 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 197 299 Q 177 293 164 286" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 165 245 C 150 236, 140 238, 128 231 C 134 246, 147 256, 165 247 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 164 245 Q 146 240 135 235" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 204 270 C 219 259, 231 261, 244 252 C 240 267, 227 278, 204 273 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 205 271 Q 223 265 237 257" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 239 208 C 253 197, 264 198, 275 190 C 271 206, 258 216, 239 211 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 240 209 Q 257 202 269 195" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 201 198 C 185 186, 174 188, 162 179 C 167 195, 180 205, 201 201 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 200 199 Q 182 191 169 184" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="cicek"><path d="M 192 154 Q 200 164 208 154 Q 204 146 196 146 Z" fill="#2d6a3b"/><path d="M 190 148 C 184 128, 193 110, 200 105 C 208 111, 217 128, 210 148 Z" fill="url(#roseOuter)"/><path d="M 194 148 C 191 130, 197 115, 202 108 C 210 116, 214 132, 207 148 Z" fill="url(#roseMid)"/><path d="M 197 122 Q 202 114 205 123" stroke="#ff99bb" stroke-width="1.3" stroke-linecap="round"/><path d="M 193 153 C 183 142, 181 127, 185 117 C 188 128, 191 139, 197 149 Z" fill="url(#leafLight)"/><path d="M 207 153 C 217 141, 219 126, 214 116 C 212 128, 209 139, 203 149 Z" fill="url(#leafDark)"/><path d="M 200 155 C 197 142, 199 130, 201 122 C 203 132, 204 143, 202 155 Z" fill="#6cc27a"/></g></g><g id="asama-5" class="gst"><path d="M 200 342 C 194 294, 210 232, 200 150" stroke="url(#stemGrad)" stroke-width="5.2" stroke-linecap="round"/><path d="M 199 278 C 182 264, 172 256, 160 242" stroke="url(#stemGrad)" stroke-width="2.7" stroke-linecap="round"/><path d="M 204 234 C 221 220, 232 214, 244 202" stroke="url(#stemGrad)" stroke-width="2.6" stroke-linecap="round"/><path d="M 197 308 L 190 305 L 197 301 Z M 205 262 L 212 258 L 205 254 Z M 202 198 L 195 194 L 202 190 Z" fill="#4f402d"/><g class="yaprak"><path d="M 198 298 C 183 288, 170 291, 156 282 C 162 298, 176 308, 198 302 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 197 299 Q 176 293 163 286" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 162 244 C 146 234, 136 237, 123 229 C 130 245, 143 255, 162 247 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 161 244 Q 142 239 130 233" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 173 254 C 166 238, 161 228, 154 218 C 170 222, 180 234, 175 254 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 173 252 Q 166 236 159 224" stroke="#9be3a6" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 204 268 C 220 257, 232 259, 246 250 C 242 266, 228 277, 204 271 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 205 269 Q 224 263 239 255" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 242 204 C 257 193, 268 194, 280 186 C 276 202, 262 213, 242 207 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 243 205 Q 261 198 274 191" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 201 196 C 184 183, 173 185, 160 176 C 166 193, 179 204, 201 199 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 200 197 Q 181 188 167 181" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/></g><g class="cicek"><path d="M 188 148 Q 172 146 168 136 Q 181 138 194 146 Z" fill="url(#leafDark)"/><path d="M 212 148 Q 228 146 232 136 Q 219 138 206 146 Z" fill="url(#leafLight)"/><path d="M 192 146 C 168 138, 164 111, 179 101 C 189 104, 198 122, 198 146 Z" fill="url(#roseOuter)"/><path d="M 208 146 C 232 138, 236 111, 221 101 C 211 104, 202 122, 202 146 Z" fill="url(#roseOuter)"/><path d="M 184 144 C 175 124, 185 96, 200 94 C 215 96, 225 124, 216 144 Z" fill="url(#roseMid)"/><path d="M 182 142 C 184 121, 196 115, 212 122 C 218 130, 212 146, 198 148 C 188 148, 183 146, 182 142 Z" fill="url(#roseOuter)" opacity="0.85"/><path d="M 190 120 C 190 106, 210 104, 211 119 C 212 130, 195 132, 194 122 C 194 115, 204 114, 204 120" fill="url(#roseHeart)" stroke="#a61e4d" stroke-width="1.2" stroke-linecap="round"/><path d="M 196 113 Q 202 109 207 114" stroke="#ffb3cc" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/></g></g><g id="asama-6" class="gst"><path d="M 200 342 C 193 292, 211 232, 200 148" stroke="url(#stemGrad)" stroke-width="5.4" stroke-linecap="round"/><path d="M 199 278 C 181 264, 170 256, 158 240" stroke="url(#stemGrad)" stroke-width="2.8" stroke-linecap="round"/><path d="M 204 234 C 222 220, 234 214, 247 200" stroke="url(#stemGrad)" stroke-width="2.7" stroke-linecap="round"/><path d="M 201 198 C 188 188, 179 183, 170 175" stroke="url(#stemGrad)" stroke-width="2.2" stroke-linecap="round"/><path d="M 197 312 L 190 308 L 197 304 Z M 205 266 L 213 262 L 205 258 Z M 202 214 L 195 210 L 202 206 Z M 202 178 L 209 174 L 202 171 Z" fill="#4f402d"/><g class="yaprak"><path d="M 198 300 C 186 290, 177 293, 169 286 C 163 289, 158 286, 153 284 C 159 299, 171 309, 184 307 C 190 308, 195 305, 198 303 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 197 300 Q 175 295 160 288" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 160 242 C 148 232, 139 235, 131 229 C 125 231, 121 229, 117 227 C 123 243, 136 254, 150 250 C 155 250, 158 247, 160 245 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 159 242 Q 138 237 124 231" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.75"/></g><g class="yaprak"><path d="M 171 252 C 164 236, 160 227, 152 216 C 169 221, 179 233, 174 252 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 171 250 Q 165 235 158 222" stroke="#9be3a6" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 204 272 C 217 261, 227 263, 236 256 C 242 258, 246 254, 250 252 C 245 268, 232 279, 218 276 C 212 277, 207 275, 204 274 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 205 272 Q 227 265 242 257" stroke="#6cc27a" stroke-width="0.9" stroke-linecap="round" opacity="0.65"/></g><g class="yaprak"><path d="M 245 202 C 258 190, 268 192, 277 185 C 282 187, 286 184, 289 182 C 284 199, 271 211, 256 208 C 251 208, 247 205, 245 204 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 246 202 Q 267 195 282 187" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.75"/><ellipse cx="268" cy="197" rx="3.4" ry="2.5" fill="url(#dewGrad)"/><circle cx="266.8" cy="196.2" r="0.9" fill="#ffffff" opacity="0.9"/></g><g class="yaprak"><path d="M 232 214 C 238 197, 243 188, 251 178 C 234 182, 224 195, 229 214 Z" fill="url(#leafDark)" stroke="#6cc27a" stroke-width="0.6"/><path d="M 232 212 Q 238 197 245 184" stroke="#6cc27a" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/></g><g class="yaprak"><path d="M 171 176 C 158 166, 148 168, 138 161 C 143 177, 155 187, 171 179 Z" fill="url(#leafLight)" stroke="#82d68f" stroke-width="0.6"/><path d="M 170 176 Q 154 171 144 166" stroke="#9be3a6" stroke-width="0.9" stroke-linecap="round" opacity="0.75"/></g><g class="cicek"><path d="M 186 146 Q 167 151 160 142 Q 175 139 190 143 Z" fill="url(#leafDark)"/><path d="M 214 146 Q 233 151 240 142 Q 225 139 210 143 Z" fill="url(#leafLight)"/><path d="M 200 142 C 166 150, 145 128, 153 103 C 160 85, 183 84, 196 102 Z" fill="url(#roseOuter)"/><path d="M 200 142 C 234 150, 255 128, 247 103 C 240 85, 217 84, 204 102 Z" fill="url(#roseOuter)"/><path d="M 174 96 C 176 74, 224 74, 226 96 C 228 118, 172 118, 174 96 Z" fill="url(#roseOuter)"/><path d="M 164 134 C 176 156, 224 156, 236 134 C 222 122, 178 122, 164 134 Z" fill="#a61e4d"/><path d="M 163 114 C 159 92, 184 82, 201 94 C 206 112, 186 136, 163 114 Z" fill="url(#roseMid)" stroke="#a61e4d" stroke-width="0.9"/><path d="M 237 114 C 241 92, 216 82, 199 94 C 194 112, 214 136, 237 114 Z" fill="url(#roseMid)" stroke="#a61e4d" stroke-width="0.9"/><path d="M 172 132 C 180 148, 220 148, 228 132 C 232 118, 214 112, 200 116 C 186 112, 168 118, 172 132 Z" fill="url(#roseMid)" stroke="#a61e4d" stroke-width="0.9"/><path d="M 176 110 C 178 90, 222 90, 224 110 C 225 128, 175 128, 176 110 Z" fill="url(#roseOuter)"/><path d="M 179 114 C 181 97, 208 92, 218 106 C 224 118, 210 134, 194 132 C 182 130, 178 122, 179 114 Z" fill="url(#roseMid)" stroke="#a61e4d" stroke-width="0.9"/><path d="M 186 112 C 187 98, 214 98, 214 112 C 214 125, 186 125, 186 112 Z" fill="url(#roseHeart)" stroke="#a61e4d" stroke-width="1"/><path d="M 189 116 C 194 124, 212 122, 212 111 C 212 103, 199 100, 193 106" stroke="#a61e4d" stroke-width="1.2" stroke-linecap="round"/><path d="M 195 110 C 195 104, 206 104, 206 111 C 206 117, 196 117, 196 112 C 196 109, 202 108, 202 111" stroke="#a61e4d" stroke-width="1.2" stroke-linecap="round"/><path d="M 164 102 Q 174 88 190 91 M 235 103 Q 225 89 211 92 M 184 136 Q 200 142 216 136" stroke="#ff99bb" stroke-width="1.1" stroke-linecap="round" opacity="0.65"/><ellipse cx="222" cy="126" rx="3.8" ry="2.9" fill="url(#dewGrad)"/><circle cx="220.8" cy="125" r="1" fill="#ffffff" opacity="0.95"/></g></g><g id="solgun" class="gst"><path d="M 200 342 C 198 296, 205 245, 224 210 C 236 188, 250 185, 258 202" stroke="#615838" stroke-width="4.8" stroke-linecap="round"/><path d="M 205 270 C 188 266, 176 270, 166 280" stroke="#615838" stroke-width="2.4" stroke-linecap="round"/><g class="yaprak"><path d="M 199 304 C 183 302, 171 312, 162 325 C 175 322, 188 317, 199 308 Z" fill="url(#leafWilt)" stroke="#bfb060" stroke-width="0.5"/><path d="M 198 306 Q 180 310 168 320" stroke="#d4c472" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/></g><g class="yaprak"><path d="M 168 279 C 152 278, 142 290, 136 304 C 149 299, 160 293, 169 282 Z" fill="url(#leafWilt)" stroke="#bfb060" stroke-width="0.5"/><path d="M 167 281 Q 152 287 142 298" stroke="#d4c472" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/></g><g class="yaprak"><path d="M 210 256 C 226 254, 238 264, 246 278 C 232 275, 220 269, 209 259 Z" fill="url(#leafWilt)" stroke="#bfb060" stroke-width="0.5"/><path d="M 211 258 Q 227 263 239 273" stroke="#d4c472" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/></g><g class="yaprak"><path d="M 224 214 C 209 216, 198 228, 194 242 C 207 236, 218 229, 225 217 Z" fill="url(#leafWilt)" stroke="#bfb060" stroke-width="0.5"/></g><g class="cicek"><path d="M 254 198 Q 264 192 270 198 Q 262 204 256 204 Z" fill="#7d7236"/><path d="M 252 203 C 236 212, 238 238, 256 244 C 276 248, 286 226, 274 208 Z" fill="url(#roseWilt)"/><path d="M 244 218 C 238 232, 246 249, 258 248 C 254 236, 252 226, 256 216 Z" fill="#8f3c58"/><path d="M 272 212 C 282 224, 280 244, 268 248 C 268 236, 268 225, 264 216 Z" fill="#8f3c58"/><path d="M 252 214 C 252 226, 268 228, 270 218 C 271 210, 256 208, 252 214 Z" fill="#a8526f" stroke="#6b283f" stroke-width="0.9"/></g></g><g id="sarmasik"><g class="yaprak"><path d="M 134 344 C 118 342, 106 356, 108 380 C 110 404, 96 420, 105 446" stroke="#2d6a3b" stroke-width="2.6" stroke-linecap="round"/><path d="M 110 364 C 98 360, 91 367, 94 377 C 102 376, 109 371, 110 364 Z" fill="url(#leafLight)"/><path d="M 108 386 C 120 384, 126 392, 121 401 C 113 399, 107 393, 108 386 Z" fill="url(#leafDark)"/><path d="M 102 412 C 90 411, 85 419, 90 428 C 98 426, 103 419, 102 412 Z" fill="url(#leafLight)"/><path d="M 104 434 C 113 434, 117 441, 112 448 C 106 446, 103 440, 104 434 Z" fill="url(#leafLight)"/></g><g class="yaprak"><path d="M 266 344 C 282 343, 294 358, 290 382 C 286 404, 298 418, 288 438" stroke="#2d6a3b" stroke-width="2.2" stroke-linecap="round"/><path d="M 288 364 C 299 361, 306 368, 302 378 C 294 376, 288 371, 288 364 Z" fill="url(#leafLight)"/><path d="M 289 388 C 277 387, 272 395, 277 404 C 285 402, 290 395, 289 388 Z" fill="url(#leafDark)"/><path d="M 292 414 C 303 414, 307 422, 301 430 C 294 428, 290 421, 292 414 Z" fill="url(#leafLight)"/></g></g>`;
  const STAGE_AT = [0, .1, .26, .42, .58, .76];    // aşama 1..6 başlangıç eşikleri (STAGES etiketleriyle aynı)
  const FADE = .03;                                // aşama geçişi: eşiğin ±FADE kadar yanında çapraz solma
  const ROSES = [[200, 110, 36, 1]];               // dokununca taç yaprağı düşecek yer (çizim koordinatı)

  const stageW = (s, i) => {
    const a = i === 0 ? 1 : smooth(clampN((s - (STAGE_AT[i] - FADE)) / (2 * FADE), 0, 1));
    const b = i === 5 ? 1 : 1 - smooth(clampN((s - (STAGE_AT[i + 1] - FADE)) / (2 * FADE), 0, 1));
    return a * b;
  };

  /* Sarmaşık: tasma arttıkça Gemini'nin iki dalına ek dallar eklenir (uzunluk ve sayı büyür, çizim sayısı sınırlı) */
  const leafPath = (len, wd) => `M0,0C${f(len * .3)},${f(-wd)} ${f(len * .7)},${f(-wd)} ${f(len)},0C${f(len * .7)},${f(wd * .9)} ${f(len * .3)},${f(wd * .9)} 0,0Z`;
  function bud(x, y, r, o) {
    return `<g opacity="${f2(o)}" transform="translate(${f(x)} ${f(y)})"><circle r="${f(r)}" fill="url(#roseOuter)"/><circle cx="${f(-r * .1)}" cy="${f(r * .05)}" r="${f(r * .72)}" fill="url(#roseMid)" stroke="#a61e4d" stroke-width=".7"/><circle cx="${f(r * .05)}" cy="${f(-r * .05)}" r="${f(r * .4)}" fill="url(#roseHeart)" stroke="#a61e4d" stroke-width=".7"/></g>`;
  }
  function extras(x) {
    if (x <= 0.0005) return '';
    const v = x * 9, stretch = 1 + .4 * Math.log(1 + v), K = Math.min(10, Math.ceil(v * 1.4));
    let out = '';
    for (let i = 0; i < K; i++) {
      const R = rng(7000 + i * 17), side = i % 2 ? 1 : -1;
      const fr = smooth(clampN((v - i / 1.4) / .8, 0, 1));
      if (fr <= .01) continue;
      const x0 = side < 0 ? 122 + R() * 34 : 244 + R() * 34, y0 = 347;
      const P = [[x0, y0], [x0 + side * (24 + R() * 14), y0 - 10 - R() * 16], [x0 + side * (46 + R() * 26) * stretch, y0 + 6 + R() * 24], [x0 + side * (52 + R() * 34) * stretch, y0 + 56 + R() * 58]];
      P[3][0] = clampN(P[3][0], -30, 336); P[3][1] = Math.min(P[3][1], 462);
      P[2][0] = clampN(P[2][0], -30, 336);
      const bz = t => { const u = 1 - t; return [0, 1].map(c => u * u * u * P[0][c] + 3 * u * u * t * P[1][c] + 3 * u * t * t * P[2][c] + t * t * t * P[3][c]); };
      const pt = p => f(p[0]) + ',' + f(p[1]);
      let s = `<path d="M${pt(P[0])}C${pt(P[1])} ${pt(P[2])} ${pt(P[3])}" pathLength="1" fill="none" stroke="#2d6a3b" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="${f2(1 - fr)}"/>`;
      const nl = 4 + (i % 2);
      for (let k = 0; k < nl; k++) {
        const u = (k + 1.2) / (nl + .6), q = bz(u), q2 = bz(Math.min(1, u + .02));
        const ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]) * 180 / Math.PI + (k % 2 ? 62 : -62);
        const op = clampN((fr - u) / .12, 0, 1);
        if (op <= 0) continue;
        s += `<path d="${leafPath(15 + R() * 6, 5.2)}" transform="translate(${f(q[0])} ${f(q[1])}) rotate(${f(ang)})" fill="url(#${k % 2 ? 'leafDark' : 'leafLight'})" stroke="#82d68f" stroke-width=".4" stroke-opacity=".6" opacity="${f2(op)}"/>`;
      }
      if (v > 1.2 + i * .5) { const e = bz(.97); s += bud(e[0], e[1], 6 + Math.min(4, Math.log(1 + v)), clampN((fr - .85) / .15, 0, 1)); }
      out += `<g class="yaprak" style="transform-origin:${f(x0)}px ${f(y0)}px;animation-duration:${(5 + R() * 3).toFixed(1)}s;animation-delay:-${(R() * 6).toFixed(1)}s">${s}</g>`;
    }
    return out;
  }

  const blob = (rx, ry, R) => {
    const j = () => 1 + (R() - .5) * .16, k = .56, a = rx * j(), b = ry * j(), c = rx * j(), d = ry * j();
    return `M0,${f(-d)}C${f(k * a)},${f(-d)} ${f(a)},${f(-k * b)} ${f(a)},0C${f(a)},${f(k * b)} ${f(k * c)},${f(d)} 0,${f(d)}C${f(-k * c)},${f(d)} ${f(-c)},${f(k * b)} ${f(-c)},0C${f(-c)},${f(-k * b)} ${f(-k * a)},${f(-d)} 0,${f(-d)}Z`;
  };

  /* ---------- sahne / DOM ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const STAGES = [[0, 'Minik filiz'], [.1, 'Genç fide'], [.26, 'Yapraklanıyor'], [.42, 'Tomurcuk veriyor'], [.58, 'İlk gül açtı'], [.76, 'Gül çalısı'], [.92, 'Gül bahçesi']];
  const stageOf = s => { let n = STAGES[0][1]; for (const [t, l] of STAGES) if (s >= t) n = l; return n; };
  const LINES = {
    ok: ['Bugün hangi kitaptayız?', 'Birlikte okuyalım mı?', 'Yapraklarım seni bekliyordu.', 'Sayfa çevirirken ben de büyüyorum.', 'Güzel bir gün, güzel bir kitap.'],
    wilt: ['Biraz susadım… bir sayfa?', 'Seni özledim, bugün okur muyuz?', 'Yapraklarım düştü, bir sayfa iyi gelir.']
  };
  let el = null, over = null, svg = null, art = null, exg = null, stEls = [], solEl = null, bubble = null, txt = null, curS = 0;
  let drawn = null, seen = null, tweenId = 0, bubbleT = 0, pokeT = 0, lastKey = '';

  function build() {
    const box = document.getElementById('plantCard');
    if (!box || box._built) return !!box;
    box._built = true;
    el = box;
    el.append(h('div', { class: 'pbg' }));
    txt = h('div', { class: 'ptxt' });
    bubble = h('div', { class: 'pbub', hidden: '' });
    el.append(txt);
    over = document.getElementById('plantOver');
    over.append(bubble);
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH); svg.setAttribute('aria-hidden', 'true');
    over.append(svg);
    art = document.createElementNS(NS, 'svg');
    art.setAttribute('viewBox', '0 0 400 500'); art.setAttribute('fill', 'none'); art.setAttribute('overflow', 'visible');
    art.setAttribute('x', f(GX - 200 * GS)); art.setAttribute('y', f(GB - 466 * GS));
    art.setAttribute('width', f(400 * GS)); art.setAttribute('height', f(500 * GS));
    art.innerHTML = ART + '<g id="gx"></g>';
    svg.append(art);
    exg = art.querySelector('#gx');
    stEls = [1, 2, 3, 4, 5, 6].map(i => art.querySelector('#asama-' + i));
    solEl = art.querySelector('#solgun');
    // sallanma: yaprak/çiçek kendi bağlandığı noktadan, her biri farklı süre ve gecikmeyle
    art.querySelectorAll('.yaprak,.cicek').forEach((g, i) => {
      const R = rng(i * 13 + 5), m = /M\s*([\d.]+)[ ,]+([\d.]+)/.exec((g.querySelector('path') || {}).getAttribute ? g.querySelector('path').getAttribute('d') : '');
      const o = g.classList.contains('cicek') || !m ? '200px 150px' : m[1] + 'px ' + m[2] + 'px';
      g.style.cssText = `transform-origin:${o};animation-duration:${(5 + R() * 3).toFixed(1)}s;animation-delay:-${(R() * 6).toFixed(1)}s`;
    });
    el.addEventListener('click', poke);
    window.addEventListener('resize', layout);
    return true;
  }
  function layout() {
    if (!el || el.hidden) return;
    const body = document.getElementById('libBody');
    const w = Math.min(el.offsetWidth, 520) + 32, sc = w / VW;   // geniş ekranda kart uzar, gül büyümez
    svg.style.width = w + 'px'; svg.style.height = (VH * sc) + 'px';
    svg.style.left = (el.offsetLeft - 16) + 'px';
    svg.style.top = (el.offsetTop - CARD_Y * sc) + 'px';
    bubble.style.top = (el.offsetTop + el.offsetHeight - 76) + 'px';
  }
  function draw(s, wk, tw, x) {
    XT = x || 0; curS = s;
    const w = smooth(clampN((wk - .1) / .5, 0, 1));          // solgun görünürlüğü
    stEls.forEach((g, i) => { const o = stageW(s, i) * (1 - w); g.style.opacity = f2(o); g.style.display = o < .01 ? 'none' : ''; });
    const k = lerp(.62, 1, clampN(s / .76, 0, 1));             // solgun, büyüklüğe göre küçük kalır
    solEl.setAttribute('transform', `translate(200 342) scale(${f2(k)}) translate(-200 -342)`);
    solEl.style.opacity = f2(w); solEl.style.display = w < .01 ? 'none' : '';
    art.querySelector('#sarmasik').style.opacity = f2(smooth(clampN(XT / .12, 0, 1)));
    exg.innerHTML = extras(XT);
    svg.classList.toggle('tw', !!tw);
    svg.classList.toggle('sad', wk > .45);
  }
  function fmtDk(d) { d = Math.max(0, Math.round(d || 0)); return d >= 60 ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk' : d + ' dk'; }
  function setText(s, wk, x, dk) {
    const pct = Math.round(s * 100);
    txt.textContent = '';
    txt.append(h('div', { class: 'pk' }, 'OKUMA ARKADAŞIN'),
      h('div', { class: 'pn' }, x > 0.0005 ? 'Taşan gül bahçesi' : stageOf(s)),
      h('div', { class: 'ps' }, wk > .3 ? 'Susadı. Bugün biraz oku, canlansın.' : (s < .05 ? 'Okudukça büyür, dokununca selam verir.' : x > 0.0005 ? 'Toplam ' + fmtDk(dk) + ' okudun. Okudukça taşıyor, sınırı yok.' : 'Okudukça büyüyor, her gün su ister.')),
      h('div', { class: 'pb' }, h('i', { style: 'width:' + Math.max(2, pct) + '%' })));
    el.classList.toggle('wilted', wk > .3);
  }
  function say(t, ms) {
    bubble.textContent = t; bubble.hidden = false; bubble.classList.remove('in'); void bubble.offsetWidth; bubble.classList.add('in');
    clearTimeout(bubbleT); bubbleT = setTimeout(() => { bubble.hidden = true; }, ms || 2800);
  }
  function fx(kind) {
    // taç yaprağı / ışıltı: gül varsa gülden, yoksa gövdeden
    const ty = GB - 466 * GS, src = (curS > .42 ? [[200, 110]] : [[200, 250]]).map(p => [GX + (p[0] - 200) * GS, ty + p[1] * GS]);
    const g = document.createElementNS(NS, 'g'); svg.append(g);
    const n = kind === 'spark' ? 14 : 9, R = Math.random;
    for (let i = 0; i < n; i++) {
      const p = src[Math.floor(R() * src.length)], e = document.createElementNS(NS, kind === 'spark' ? 'circle' : 'path');
      const dx = (R() - .5) * 90, dy = 60 + R() * 110, rot = (R() - .5) * 420, dl = R() * .5;
      if (kind === 'spark') { e.setAttribute('r', f2(1.5 + R() * 2.2)); e.setAttribute('fill', '#fff2a8'); e.setAttribute('cx', f(p[0] + (R() - .5) * 60)); e.setAttribute('cy', f(p[1] - R() * 50)); e.setAttribute('class', 'fxs'); }
      else { e.setAttribute('d', blob(5.5, 3.8, R)); e.setAttribute('fill', '#ff6b9a'); e.setAttribute('class', 'fxp'); }
      e.style.cssText = `--dx:${f(dx)}px;--dy:${f(dy)}px;--rot:${f(rot)}deg;animation-delay:${dl.toFixed(2)}s`;
      if (kind === 'spark') g.append(e);
      else { const o = document.createElementNS(NS, 'g'); o.setAttribute('transform', `translate(${f(p[0])} ${f(p[1])})`); o.append(e); g.append(o); }
    }
    setTimeout(() => g.remove(), 3200);
  }
  function poke() {
    if (!svg) return;
    const st = window.okuyucuGul.getState();
    svg.classList.remove('poke'); void svg.getBoundingClientRect(); svg.classList.add('poke');
    clearTimeout(pokeT); pokeT = setTimeout(() => { svg.classList.remove('poke'); }, 1800);
    el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing');
    showQuote().then(ok => { if (!ok) { const L = st.soluk > .3 ? LINES.wilt : LINES.ok; say(L[Math.floor(Math.random() * L.length)]); } });
    if (st.soluk < .3) fx(st.buyume > .45 ? 'petal' : 'spark'); else fx('spark');
  }
  /* ---------- dokununca vurgulanmış bir cümle ---------- */
  let quote = null, lastHl = '';
  function pageName(b, page) {
    if (typeof S !== 'undefined' && S.cur && S.cur.id === b.id && typeof labelOf === 'function') return labelOf(page);
    if (b.lab && b.lab.t === 'off') { const v = page + 1 - b.lab.d; if (v >= 1) return String(v); }
    return String(page + 1);
  }
  async function allHighlights() {
    const out = [];
    if (typeof DB === 'undefined' || !DB.db || typeof activeBooks !== 'function') return out;
    for (const b of activeBooks()) {
      let ms = []; try { ms = await DB.byBook('bookmarks', b.id); } catch (e) {}
      for (const m of ms) for (const x of (m.hl || [])) if (x.text && x.text.trim()) out.push({ b, m, x });
    }
    return out;
  }
  function hideQuote() {
    if (!quote || quote.hidden) return;
    quote.classList.remove('in'); quote.classList.add('out');
    setTimeout(() => { if (quote.classList.contains('out')) { quote.hidden = true; quote.classList.remove('out'); layout(); } }, 260);
  }
  async function showQuote() {
    const all = await allHighlights();
    if (!quote) {
      quote = h('div', { class: 'gquote', hidden: '', role: 'button', tabindex: '0' });
      el.after(quote);
    }
    quote.textContent = ''; quote.classList.remove('out', 'empty');
    if (!all.length) {
      quote.classList.add('empty');
      quote.append(h('div', { class: 'gq' }, 'Henüz vurguladığın bir cümle yok.'),
        h('div', { class: 'gsrc' }, 'Bir sayfaya yer imi ekle, sonra Yer imleri\'nden o sayfayı açıp beğendiğin cümleye uzun basarak vurgula. Bana dokununca onları sana hatırlatırım.'));
      quote.onclick = hideQuote;
    } else {
      const pool = all.length > 1 ? all.filter(q => q.x.id !== lastHl) : all;
      const q = pool[Math.floor(Math.random() * pool.length)]; lastHl = q.x.id;
      const t = q.x.text.length > 280 ? q.x.text.slice(0, 278).replace(/\s+\S*$/, '') + '…' : q.x.text;
      quote.append(h('div', { class: 'gq' }, '“' + t + '”'),
        h('div', { class: 'gsrc' }, h('span', { class: 'gbook' }, q.b.name), ' · s. ' + pageName(q.b, q.m.page)),
        h('div', { class: 'ggo' }, 'Sayfayı aç ›'));
      quote.onclick = () => { if (typeof openPreview === 'function') openPreview(q.b.id, q.m.id); };
    }
    const x = h('button', { class: 'gx', 'aria-label': 'Kapat' }, '×');
    x.addEventListener('click', e => { e.stopPropagation(); hideQuote(); });
    quote.append(x);
    quote.hidden = false; quote.classList.remove('in'); void quote.offsetWidth; quote.classList.add('in');
    layout();
    return all.length > 0 ? (say(['Senin için bir cümle seçtim.', 'Bunu hatırlıyor musun?', 'Altını çizdiğin bir satır.'][Math.floor(Math.random() * 3)], 2400), true) : false;
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function backOut(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function tween(from, to) {
    const id = ++tweenId, t0 = performance.now(), dur = (to.soluk < from.soluk ? 1900 : to.buyume + to.tasma > from.buyume + from.tasma ? 2600 : 2200);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { draw(to.buyume, to.soluk, false, to.tasma); drawn = to; return; }
    const revive = to.soluk < from.soluk - .05, grow = to.buyume + to.tasma > from.buyume + from.tasma + .003;
    if (revive) setTimeout(() => { say('Beni kurtardın, teşekkürler!', 3200); fx('spark'); }, dur * .55);
    else if (grow) setTimeout(() => { say('Büyüdüm! Okumaya devam.', 3000); fx('spark'); }, dur * .6);
    else if (to.soluk > from.soluk + .05) say('Susadım…', 3000);
    let last = 0;
    const step = now => {
      if (id !== tweenId) return;
      const u = clampN((now - t0) / dur, 0, 1);
      if (now - last > 30 || u >= 1) {
        last = now;
        const e = ease(u), eb = to.soluk < from.soluk ? backOut(u) : e;
        draw(lerp(from.buyume, to.buyume, e), clampN(lerp(from.soluk, to.soluk, eb), 0, 1), u < 1, lerp(from.tasma || 0, to.tasma || 0, e));
      }
      if (u < 1) requestAnimationFrame(step); else drawn = to;
    };
    requestAnimationFrame(step);
  }
  function visible() { const v = document.getElementById('libView'); return v && !v.hidden && !document.hidden; }
  function render() {
    if (!build()) return;
    const on = typeof activeBooks === 'function' && activeBooks().length > 0;
    el.hidden = !on; if (over) over.hidden = !on;
    if (!on) { if (quote) quote.hidden = true; return; }
    if (!visible()) return;
    const st = window.okuyucuGul.getState();
    layout();
    setText(st.buyume, st.soluk, st.tasma, st.dk);
    const key = f2(st.buyume * 1000) + '|' + f2(st.soluk * 100) + '|' + f2(st.tasma * 1000);
    if (key === lastKey && svg.firstChild) return;
    lastKey = key;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('gulGorulen')); } catch (e) {}
    const from = drawn || saved;
    try { localStorage.setItem('gulGorulen', JSON.stringify(st)); } catch (e) {}
    if (from && (Math.abs(from.buyume - st.buyume) + Math.abs((from.tasma || 0) - st.tasma) > .003 || Math.abs(from.soluk - st.soluk) > .05)) {
      draw(from.buyume, from.soluk, false, from.tasma); tween(from, st);
    } else { ++tweenId; draw(st.buyume, st.soluk, false, st.tasma); drawn = st; }
  }
  window.gulRender = render;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(render, 50); });
  if (window.okuyucuGul) window.okuyucuGul.onChange(() => { try { render(); } catch (e) {} });
  window.gulDraw = (s, wk, x, dk) => { build(); el.hidden = false; over.hidden = false; layout(); setText(s, wk, x || 0, dk || 0); draw(s, wk, false, x || 0); };   // sadece deneme için
})();
