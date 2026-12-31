import {useEffect,useState} from 'react';
import {asset} from './audio';
import type {BookIndex} from './bookMatch';

let library:BookIndex|undefined;
export async function loadBookData<T>(file:string){
  const r=await fetch(asset('books/'+file+'.json'));
  if(!r.ok)throw Error('Unavailable');
  return r.json() as Promise<T>;
}
export function useBookIndex(){
  const [data,set]=useState(library);
  useEffect(()=>{
    if(data)return;
    let active=true;
    loadBookData<BookIndex>('reading-index').then(v=>{library=v;if(active)set(v)}).catch(()=>{if(active)set({})});
    return ()=>{active=false};
  },[data]);
  return data;
}
