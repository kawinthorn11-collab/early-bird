import type { CourseFile } from './courses';

const files=import.meta.glob<CourseFile>('../content/courses/*.json',{import:'default'});

export function loadClass(code:string) {
  return files['../content/courses/'+code+'.json']?.();
}
