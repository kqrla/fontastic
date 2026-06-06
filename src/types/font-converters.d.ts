declare module "ttf2woff" {
  const ttf2woff: (input: Uint8Array | ArrayLike<number>) => Uint8Array;
  export default ttf2woff;
}
declare module "wawoff2" {
  export function compress(input: Uint8Array): Promise<Uint8Array>;
  export function decompress(input: Uint8Array): Promise<Uint8Array>;
}