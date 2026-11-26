/** NSFW 18+ confirmation gate shown before adult-content sections of the Muse app. */

export function AgeGate({ onConfirm, onDeny }: { onConfirm: () => void; onDeny: () => void }) {
  return (
    <div className="age-gate" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
      <div className="age-gate-icon" aria-hidden="true">18+</div>
      <div className="age-gate-title" id="age-gate-title">Age Verification</div>
      <div className="age-gate-text">You must be 18+ to access NSFW content.</div>
      <div className="age-gate-btns">
        <button className="btn btn-gold" onClick={onConfirm}>I am 18+</button>
        <button className="btn btn-gold age-gate-deny" onClick={onDeny}>Under 18</button>
      </div>
    </div>
  );
}
