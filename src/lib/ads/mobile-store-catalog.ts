import 'server-only';
import { mobileJson } from '@/lib/supabase/mobile-context';

/** Explicit shopping view, independent of the marketing consent/paid-plan ad gate. */
export async function mobileStoreCatalog() {
  const items: Array<{id:string,title:string,type:'physical'|'book',href:string}>=[];
  const seen=new Set<string>();
  for(const type of ['physical','book'] as const) {
    for(let page=1;page<=100;page++){
      let body:any;
      try{
        const response=await fetch('https://ilmai.store/api/products?sort=newest&pageSize=50&page='+page+'&productType='+type,{cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok)break;body=await response.json();
      }catch{break;}
      if(!Array.isArray(body.items))break;
      const rows=body.items.slice(0,50);
      let fresh=0;
      for(const product of rows){
        if(!product||product.productType!==type||typeof product.id!=='string'||!product.id||seen.has(product.id))continue;
        seen.add(product.id);fresh++;
        if(typeof product.slug!=='string'||!/^[-a-z0-9]+$/i.test(product.slug)||typeof product.title!=='string'||!product.title.trim())continue;
        items.push({id:product.id,title:product.title,type,href:'https://ilmai.store/store/'+product.slug});
      }
      if(!fresh||rows.length<50||(typeof body.total==='number'&&page*50>=body.total))break;
    }
  }
  return mobileJson({items});
}
