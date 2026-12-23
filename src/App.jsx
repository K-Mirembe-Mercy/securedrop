import { useEffect, useState } from 'react';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import outputs from '../amplify_outputs.json';

Amplify.configure(outputs);
const client = generateClient();

async function call(request) {
  const { data, errors } = await request;
  if (errors?.length) throw new Error(errors[0].message);
  let out = data;
  while (typeof out === 'string') out = JSON.parse(out);
  return out;
}
const link = id => `${location.origin}/#s=${id}`;

export function Receive({ id }) {
  const [msg, setMsg] = useState('');
  async function get() {
    setMsg('Checking the link…');
    try {
      const { url } = await call(client.queries.getDownload({ id }, { authMode: 'apiKey' }));
      location.assign(url);
      setMsg('Download started.');
    } catch (e) { setMsg(e.message); }
  }
  return <section className="panel">
    <h2>Someone sent you a file</h2>
    <p>Only download it if you know and trust the sender.</p>
    <button onClick={get}>Download file</button>
    <p role="status">{msg}</p>
  </section>;
}

export function Dashboard({ signOut }) {
  const [shares, setShares] = useState(null);
  const [file, setFile] = useState(null);
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => call(client.queries.listShares())
    .then(s => setShares(s.sort((a, b) => b.createdAt - a.createdAt)))
    .catch(e => setMsg(e.message));
  useEffect(() => { load(); }, []);

  async function upload() {
    setBusy(true); setMsg('Uploading…');
    try {
      const { id, upload } = await call(client.mutations.createShare({ fileName: file.name, size: file.size, hours }));
      const form = new FormData();
      Object.entries(upload.fields).forEach(([k, v]) => form.append(k, v));
      form.append('file', file);
      const res = await fetch(upload.url, { method: 'POST', body: form });
      if (!res.ok) {
        await call(client.mutations.revokeShare({ id }));
        throw new Error('Upload failed. Try again.');
      }
      setMsg('Link ready. Copy it below.');
      setFile(null);
    } catch (e) { setMsg(e.message); }
    setBusy(false); load();
  }
  const copy = id => navigator.clipboard.writeText(link(id)).then(() => setMsg('Link copied.'));
  const revoke = id => call(client.mutations.revokeShare({ id }))
    .then(() => { setMsg('Link revoked.'); load(); }).catch(e => setMsg(e.message));

  return <>
    <section className="panel">
      <label className="drop" onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); setFile(e.dataTransfer.files[0]); }}>
        <input type="file" onChange={e => setFile(e.target.files[0])} />
        <strong>{file ? file.name : 'Choose or drop a file'}</strong>
        <span>Up to 10 MB</span>
      </label>
      <fieldset><legend>Link lasts</legend>
        {[[1, '1 hour'], [24, '1 day'], [168, '7 days']].map(([h, t]) =>
          <button key={h} className="chip" aria-pressed={hours === h} onClick={() => setHours(h)}>{t}</button>)}
      </fieldset>
      <button disabled={!file || busy} onClick={upload}>Create link</button>
      <p role="status">{msg}</p>
    </section>

    <h2>Your links</h2>
    {shares === null ? <p>Loading…</p> : !shares.length ? <p>No links yet. Upload a file to make one.</p> :
      <ul>{shares.map(s => {
        const left = s.expiresAt - Date.now();
        const live = !s.revoked && left > 0;
        return <li key={s.id} className={live ? '' : 'closed'}>
          <strong>{s.fileName}</strong>
          <span>{s.revoked ? 'Revoked' : left <= 0 ? 'Expired' : `${Math.ceil(left / 3600000)} h left`}, {s.downloads} download requests</span>
          {live && <>
            <progress max={s.expiresAt - s.createdAt} value={left} aria-label="Time left" />
            <button className="chip" onClick={() => copy(s.id)}>Copy link</button>
            <button className="chip danger" onClick={() => revoke(s.id)}>Revoke</button>
          </>}
        </li>;
      })}</ul>}
    <button className="chip" onClick={signOut}>Sign out</button>
  </>;
}
