import { Fragment, memo } from 'react';
import styles from './quick-help.module.css';

const ARABIC = /\p{Script=Arabic}/u;
const RUNS = /([\p{Script=Arabic}\u200c\u200d\p{M}]+(?:[ \t]+[\p{Script=Arabic}\u200c\u200d\p{M}]+)*)/gu;

/** While tokens arrive, render lightweight escaped text rather than repeatedly
 * parsing incomplete Markdown, code, formulas and charts. The finished reply
 * uses the existing rich renderer and retains its Copy and Preview actions. */
export const QuickHelpStreamingText = memo(function QuickHelpStreamingText({ content }: { content: string }) {
  return (
    <div className={`${styles.answer} whitespace-pre-wrap break-words`} dir="auto" data-quick-help-streaming>
      {content.split(RUNS).map((part, index) => ARABIC.test(part)
        ? <span key={index} className="quick-help-urdu" lang="ur">{part}</span>
        : <Fragment key={index}>{part}</Fragment>)}
    </div>
  );
});
