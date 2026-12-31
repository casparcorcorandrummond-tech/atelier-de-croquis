import { expect, test, vi } from 'vitest';
import { chargerWasm } from '../../src/recognition/infer';
const bytes = Uint8Array.from([0,97,115,109,1,0,0,0]);
const url = 'https://example.test/atelier-de-croquis/ort/ort-wasm-simd-threaded.wasm';
test('téléchargement asynchrone du moteur, même origine et chemin absolu', async () => {
  const load = vi.fn(async () => new Response(bytes));
  expect(await chargerWasm(url, load)).toEqual(bytes);
  expect(load).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledWith(url, { cache: 'default' });
});
test('échec du premier chargement : nouvelle tentative sans cache HTTP', async () => {
  const load = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError('NetworkError')).mockResolvedValueOnce(new Response(bytes));
  expect(await chargerWasm(url, load)).toEqual(bytes);
  expect(load).toHaveBeenNthCalledWith(2, url, { cache: 'reload' });
});
test('une page HTML ou un HTTP 404 ne sont pas transmis au moteur', async () => {
  const load = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('<html>Oops</html>')).mockResolvedValueOnce(new Response('', { status: 404 }));
  await expect(chargerWasm(url, load)).rejects.toThrow('Impossible de charger le moteur');
  expect(load).toHaveBeenCalledTimes(2);
});
