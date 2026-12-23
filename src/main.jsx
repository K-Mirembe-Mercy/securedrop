import { createRoot } from 'react-dom/client';
import { Amplify } from 'aws-amplify';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import outputs from '../amplify_outputs.json';
import { Dashboard, Receive } from './App.jsx';
import './style.css';

Amplify.configure(outputs);
const shared = new URLSearchParams(location.hash.slice(1)).get('s');
window.addEventListener('hashchange', () => location.reload());

createRoot(document.getElementById('root')).render(
  <main>
    <h1>SecureDrop</h1>
    <p className="lead">Send a file through a link that closes itself.</p>
    {shared ? <Receive id={shared} /> :
      <Authenticator>{({ signOut }) => <Dashboard signOut={signOut} />}</Authenticator>}
  </main>
);
