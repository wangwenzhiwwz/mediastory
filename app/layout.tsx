import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export const metadata: Metadata = {
  title: "MediaStory · 短视频分镜工作台",
  description: "为短视频与广告小团队打造的脚本、分镜和拍摄协作工具。",
  icons: {
    icon: [
      { url: "/favicon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    apple: [
      { url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
};

const bootPrefetchScript = `(function(){try{var th=localStorage.getItem("mediastory-theme");if(th==="dark"||th==="light"){document.documentElement.setAttribute("data-theme",th);}var lg=localStorage.getItem("mediastory-lang")||"";if(lg!=="zh"&&lg!=="en"){var nl=(navigator.languages&&navigator.languages[0])||navigator.language||"zh";lg=String(nl).toLowerCase().indexOf("zh")===0?"zh":"en";}document.documentElement.lang=lg==="zh"?"zh-CN":"en";var hasSess=localStorage.getItem("mediastory-has-session")==="1";var k=localStorage.getItem("mediastory-key")||sessionStorage.getItem("mediastory-key")||"";if(!k&&document.cookie){var m=document.cookie.match(/(?:^|;\\s*)mediastory-key=([^;]+)/);if(m)k=decodeURIComponent(m[1]);}if(!hasSess&&!k)return;var v=localStorage.getItem("mediastory-ws-version")||"";var h={};if(k)h["x-access-key"]=k;if(v)h["x-workspace-version"]=v;window.__MS_BOOT_KEY__=k;window.__MS_BOOT_VER__=v;window.__MS_BOOT_FETCH__=fetch("/api/workspace",{headers:h,credentials:"same-origin"}).then(function(r){if(!r.ok)return{ok:false,status:r.status,version:""};var ver=r.headers.get("x-workspace-version")||r.headers.get("etag")||"";return r.json().then(function(data){return{ok:true,status:r.status,version:ver,data:data};});}).catch(function(){return null;});}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootPrefetchScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
