import aliases from '../content/shared-illustrations.json';

const index:Record<string,string>=aliases;
export function illustrationFile(file:string) {
  return import.meta.env.PROD && Object.hasOwn(index,file) ? index[file] : file;
}
