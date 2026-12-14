'use client';
import { useContext,type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { HouseAdBanner,ManagedAdContext } from './HouseAdBanner';
import { showManagedPageAds } from '@/lib/ads/page-placement';
export function ManagedPageAds({children}:{children:ReactNode}){
 const parentManaged=useContext(ManagedAdContext);
 const pathname=usePathname()||'';
 if(parentManaged)return <>{children}</>;
 const show=showManagedPageAds(pathname);
 return <ManagedAdContext.Provider value={true}>
  {show&&<div className="mb-4 print:hidden"><HouseAdBanner managed fixedIndex={0} slot="store_products"/></div>}
  {children}
  {show&&<div className="mt-4 print:hidden"><HouseAdBanner managed fixedIndex={1} slot="store_products"/></div>}
 </ManagedAdContext.Provider>;
}
