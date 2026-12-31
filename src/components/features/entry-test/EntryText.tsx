'use client';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { normalizeLatexDelimiters } from '@/lib/utils/normalizeLatexDelimiters';
/** Ordinary stems stay literal. Math delimiters render locally; source text cannot mount
 * images, links, HTML or arbitrary code, or trigger any external resource request. */
export function EntryText({text}:{text:string}){
 if(!/[\\$]/.test(text)) return <>{text}</>;
 return <ReactMarkdown skipHtml remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex,{strict:false,trust:false}]]}
   components={{p:({children})=><>{children}</>,a:({children})=><>{children}</>,img:({alt})=><>{alt||''}</>}}>
   {normalizeLatexDelimiters(text)}
 </ReactMarkdown>;
}
