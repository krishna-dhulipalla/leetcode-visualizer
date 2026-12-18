import React, { useEffect, useRef, useState } from "react";
import { isReferenceCase, shareURL } from "./share.js";

export default function ShareDialog({ problem, draft, mode, view, event, close }) {
  const dialog = useRef(null);
  const field = useRef(null);
  const [copied, setCopied] = useState("");
  const [includeCode, setIncludeCode] = useState(false);
  const reference = isReferenceCase(problem, draft);
  const url = shareURL(document.baseURI, problem, draft, { includeCode, event, mode, view });
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Link copied");
    } catch {
      field.current?.select();
      setCopied("Select Copy from the text menu or press Ctrl/⌘ + C.");
    }
  }

  return (
    <dialog ref={dialog} className="library share-dialog" aria-labelledby="share-title" onCancel={close}
      onClick={e => {if (e.target === dialog.current) close();}}>
      <div className="library-inner">
        <div className="row">
          <h2 id="share-title">Share visualization</h2>
          <button className="subtle" aria-label="Close sharing" onClick={close}>✕</button>
        </div>
        <strong>{problem.title}</strong>
        {reference ? <p>Example {draft.active + 1}{event ? ` · Opens at trace event ${event}` : ""}. Your notes and drafts stay private.</p> :
          <>
            {problem.id !== "custom" && !includeCode && <p>The default link opens the original example. It leaves out your edits.</p>}
            <label className="share-option">
              <input type="checkbox" checked={includeCode} onChange={e => {setIncludeCode(e.target.checked); setCopied("");}} />
              Include my Python code and current test case
            </label>
            <small>Anyone with this link can read the included code, input, expected output and run settings. Remove private data first. Notes and other cases stay on this device.</small>
          </>}
        {url ? <>
          <input aria-label="Visualization link" readOnly ref={field} value={url} onFocus={e => e.target.select()} />
          <div className="row">
            <span aria-live="polite">{copied}</span>
            <button className="primary-button" onClick={copy}>Copy link</button>
          </div>
        </> : includeCode && <p role="alert">This link is too long. Shorten the code or test case and try again.</p>}
      </div>
    </dialog>
  );
}
