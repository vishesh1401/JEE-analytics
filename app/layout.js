import '@fontsource-variable/public-sans';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './globals.css';

export const metadata = {
  title: 'JEE Analytics',
  description: 'A study workspace for tracking and reviewing JEE Main mock tests.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('jee-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
