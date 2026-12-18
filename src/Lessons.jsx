import React, { useEffect, useRef, useState } from "react";
import { problems } from "./problems.js";
import { problemPath } from "./problemPaths.js";

export function Library({ current, completed, close }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const matches = problems.filter(p =>
    [p.title, p.topic].join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter === "All" || filter === p.difficulty || (filter === "To learn" && !completed.includes(p.id)) ||
      (filter === "Reviewed" && completed.includes(p.id)))
  );
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className="library" onCancel={close} aria-label="Problem library"
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <div className="library-inner">
        <div className="row">
          <h2>Problem library</h2>
          <button className="subtle" onClick={close} aria-label="Close library">✕</button>
        </div>
        <div className="row">
          <input autoFocus placeholder="Search number, title or topic" aria-label="Search problems"
            value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="Filter problems" value={filter} onChange={e => setFilter(e.target.value)}>
            {["All", "Easy", "Medium", "To learn", "Reviewed"].map(f => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="row">
          <small>{completed.length} of {problems.length} reviewed</small>
          <a className="link" href="./#scratchpad" onClick={close}>+ My own solution</a>
        </div>
        <div className="catalog">
          {matches.length ? matches.map(p => (
            <a key={p.id} href={problemPath(p)} className={current === p.id ? "current" : ""} onClick={close}>
              <span>{completed.includes(p.id) ? "✓ " : ""}{p.title}<small>{p.topic}</small></span>
              <span className={p.difficulty}>{p.difficulty}</span>
            </a>
          )) : <p>No matches. Try a different topic or filter.</p>}
        </div>
      </div>
    </dialog>
  );
}

function PointerLesson() {
  const [step, setStep] = useState(0);
  const numbers = [2, 7, 11, 15];
  const right = numbers.length - step - 1;
  const sum = numbers[0] + numbers[right];
  return (
    <section className="pointer-lesson">
      <div className="row">
        <span className="eyebrow">Worked example</span>
        <span>Target <b>9</b></span>
      </div>
      <div className="mini-array">
        {numbers.map((num, i) => (
          <div key={num} className={i === 0 ? "start" : i === right ? "end" : i > right ? "faded" : ""}>
            <span>{i === 0 ? "l ↓" : i === right ? "r ↓" : ""}</span>
            <strong>{num}</strong><small>{i}</small>
          </div>
        ))}
      </div>
      <div className="row lesson-step">
        <div aria-live="polite">
          <b>2 + {numbers[right]} = {sum}</b>
          <div>{sum === 9 ? "Match. Add one to both indices to get [1, 2]." : "Too high. Move r one position to the left."}</div>
        </div>
        <button className="secondary-button" onClick={() => setStep((step + 1) % 3)}>
          {step === 2 ? "Replay ↺" : "Move r ←"}
        </button>
      </div>
    </section>
  );
}

function RunOptions() {
  return (
    <details className="tips">
      <summary>How do I test my own code?</summary>
      <p>Use a Python Solution method or a top-level function. To choose a helper, enter its name under Run settings.
        For in-place problems, enter the parameter to check, such as <code>nums</code>.</p>
      <p>Paste named or positional values separated by commas or line breaks. Quote strings.
        Leave Expected blank to explore a trace without grading.</p>
      <pre>{"nums = [2, 7, 11, 15], target = 9\n\n[2, 7, 11, 15]\n9"}</pre>
      <p>For a design class, supply an operation array and a matching array of argument lists.
        Use <code>pick</code> for guess and <code>bad</code> for isBadVersion.</p>
      <pre>{'["MinStack","push","top"]\n[[],[3],[]]'}</pre>
      <p>Click a line number to pause playback there. Use Ctrl/⌘ + Enter to run, arrow keys to step, and Escape to stop.</p>
    </details>
  );
}

export function Guide({ problem, shared, notes, setNotes, reviewed, toggleReviewed, mode, switchMode }) {
  const own = problem.id === "custom";
  return (
    <article className="guide">
      <div className="row">
        <div className="tags">
          {own ? <span>Scratchpad</span> : <><span className={problem.difficulty}>{problem.difficulty}</span><span>{problem.topic}</span></>}
        </div>
        {!own && <button aria-pressed={reviewed} onClick={toggleReviewed} className="subtle">
          {reviewed ? "✓ Reviewed" : "Mark reviewed"}
        </button>}
      </div>
      <h1>{problem.title}</h1>
      <p>{problem.goal || "Paste a function or class in the editor. Add a few small cases, then run them to inspect your variables and output."}</p>
      {problem.id === "two-sum-ii" && mode === "example" && <PointerLesson />}
      {!own && <>
        <div className="prompt">
          <div className="eyebrow">Think it through</div>
          <p>{problem.question}</p>
          <details>
            <summary>Show hint</summary>
            <p>{problem.hint}</p>
          </details>
        </div>
        <details className="cost">
          <summary>Reference complexity</summary>
          <p>Time <code>{problem.time}</code> · Extra space <code>{problem.space}</code></p>
        </details>
        <button className="link" onClick={switchMode}>
          {mode === "example" ? "Try it yourself with a starter →" : "View the example solution →"}
        </button>
      </>}
      <RunOptions />
      {!shared && <label className="notes">
        <span className="eyebrow">My notes</span>
        <textarea rows={3} placeholder="What did you learn? Which edge case surprised you?"
          value={notes} onChange={e => setNotes(e.target.value)} />
      </label>}
      <nav className="problem-directory" aria-label="Problem directory">
        <h2>Explore Python visualizations</h2>
        <p>Run all {problems.length} problems for free in your browser.</p>
        <ul>{problems.map(item => (
          <li key={item.id}><a href={problemPath(item)}>{item.title}</a></li>
        ))}</ul>
      </nav>
    </article>
  );
}
