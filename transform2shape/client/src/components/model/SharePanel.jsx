import { useState } from 'react';
import { Check, Copy, Globe, Link2, RefreshCw } from 'lucide-react';
import Switch from '../ui/Switch.jsx';
import { modelApi } from '../../api/endpoints.js';
import { errMsg } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function SharePanel({ model, onUpdated }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const url = model.shareToken ? `${window.location.origin}/s/${model.shareToken}` : '';

  const toggle = async (v) => {
    try { onUpdated(await modelApi.patch(model.id, { isPublic: v })); } catch (e) { toast.error(errMsg(e)); }
  };
  const rotate = async () => {
    try { onUpdated(await modelApi.rotateShare(model.id)); toast.success('Old link revoked, new link created'); } catch (e) { toast.error(errMsg(e)); }
  };
  const copy = async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); };

  return (
    <div className="stack">
      <Switch checked={model.isPublic} onChange={toggle} label="Anyone with the link can view & download" />
      {model.isPublic && url ? (
        <>
          <div className="share-box"><input className="input mono" readOnly value={url} onFocus={(e) => e.target.select()} />
            <button className="btn btn-ghost btn-icon" onClick={copy} aria-label="Copy link">{copied ? <Check size={18} color="#6fcf97" /> : <Copy size={18} />}</button></div>
          <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={rotate}><RefreshCw size={14} /> Revoke &amp; create new link</button>
        </>
      ) : (
        <p className="hint"><Globe size={13} style={{ verticalAlign: -2 }} /> Private. Turn on sharing to get a public viewer link.</p>
      )}
      <p className="hint"><Link2 size={13} style={{ verticalAlign: -2 }} /> Shared pages never expose your account details or source photos' metadata.</p>
    </div>
  );
}
