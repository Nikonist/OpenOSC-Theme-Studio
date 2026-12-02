/* OpenOSC Theme Studio - tiny Windows launcher (no C runtime, Windows 7 and later, 32-bit).
   Unpacks the embedded web app to %TEMP%\OpenOSC-Theme-Studio and opens it in Edge or Chrome
   as an application window; falls back to the default browser. */
typedef unsigned short WCHAR; typedef unsigned long DWORD; typedef int BOOL; typedef void *HANDLE;
typedef unsigned int UINT; typedef const WCHAR *LPCWSTR; typedef WCHAR *LPWSTR;
#define WINAPI __stdcall
#define DECL(ret,lib,name,args) __declspec(dllimport) ret WINAPI name args
DECL(DWORD,k,GetTempPathW,(DWORD,LPWSTR));
DECL(BOOL,k,CreateDirectoryW,(LPCWSTR,void*));
DECL(HANDLE,k,CreateFileW,(LPCWSTR,DWORD,DWORD,void*,DWORD,DWORD,HANDLE));
DECL(BOOL,k,WriteFile,(HANDLE,const void*,DWORD,DWORD*,void*));
DECL(BOOL,k,CloseHandle,(HANDLE));
DECL(void,k,ExitProcess,(UINT));
DECL(DWORD,k,GetFileAttributesW,(LPCWSTR));
DECL(DWORD,k,ExpandEnvironmentStringsW,(LPCWSTR,LPWSTR,DWORD));
DECL(BOOL,k,CreateProcessW,(LPCWSTR,LPWSTR,void*,void*,BOOL,DWORD,void*,LPCWSTR,void*,void*));
DECL(int,k,WideCharToMultiByte,(UINT,DWORD,LPCWSTR,int,char*,int,const char*,BOOL*));
DECL(HANDLE,s,ShellExecuteW,(HANDLE,LPCWSTR,LPCWSTR,LPCWSTR,LPCWSTR,int));
DECL(int,u,MessageBoxW,(HANDLE,LPCWSTR,LPCWSTR,UINT));

extern const unsigned char app_html[]; extern const unsigned long app_html_size;

static void zero(void *p, unsigned n){ volatile char *c=(volatile char*)p; while(n--) *c++=0; }
static unsigned wlen(LPCWSTR s){ unsigned n=0; while(s[n]) n++; return n; }
static void wcat(LPWSTR d, LPCWSTR s){ unsigned n=wlen(d), i=0; while((d[n+i]=s[i])) i++; }
static void wcpy(LPWSTR d, LPCWSTR s){ d[0]=0; wcat(d,s); }

/* file:///C:/Users/Name/AppData/... with every non-safe byte percent-encoded (UTF-8) */
static void make_url(LPWSTR out, LPCWSTR path){
  static const char hexd[]="0123456789ABCDEF"; static char u8[1500]; int n=WideCharToMultiByte(65001,0,path,-1,u8,sizeof u8,0,0);
  unsigned o=0; const WCHAR pre[]={'f','i','l','e',':','/','/','/',0}; wcpy(out,pre); o=wlen(out);
  for(int i=0;i<n-1;i++){ unsigned char c=(unsigned char)u8[i];
    if(c=='\\') out[o++]='/';
    else if((c>='A'&&c<='Z')||(c>='a'&&c<='z')||(c>='0'&&c<='9')||c=='-'||c=='_'||c=='.'||c=='/'||c==':'||c=='~') out[o++]=c;
    else { out[o++]='%'; out[o++]=hexd[c>>4]; out[o++]=hexd[c&15]; } }
  out[o]=0;
}
static int try_browser(LPCWSTR pattern, LPCWSTR url){
  static WCHAR exe[600], cmd[2200]; ExpandEnvironmentStringsW(pattern,exe,600);
  if(GetFileAttributesW(exe)==0xFFFFFFFFul) return 0;
  const WCHAR q[]={'"',0}, a[]={'"',' ','-','-','a','p','p','=',0}, w[]={' ','-','-','w','i','n','d','o','w','-','s','i','z','e','=','1','2','8','0',',','8','2','0',0};
  wcpy(cmd,q); wcat(cmd,exe); wcat(cmd,a); wcat(cmd,url); wcat(cmd,w);
  unsigned char si[68], pi[16]; zero(si,sizeof si); zero(pi,sizeof pi); *(DWORD*)si=68;
  if(!CreateProcessW(0,cmd,0,0,0,0,0,0,si,pi)) return 0;
  CloseHandle(*(HANDLE*)pi); CloseHandle(*(HANDLE*)(pi+4)); return 1;
}
void __stdcall start(void){
  static WCHAR dir[600], file[700], url[2000];
  DWORD n=GetTempPathW(500,dir); if(!n||n>500){ MessageBoxW(0,L"Cannot find the temporary folder.",L"OpenOSC Theme Studio",0x10); ExitProcess(1); }
  wcat(dir,L"OpenOSC-Theme-Studio\\"); CreateDirectoryW(dir,0);
  wcpy(file,dir); wcat(file,L"index.html");
  HANDLE h=CreateFileW(file,0x40000000,0,0,2,0x80,0);
  if(h==(HANDLE)-1){ MessageBoxW(0,L"Cannot write the application file to the temporary folder.",L"OpenOSC Theme Studio",0x10); ExitProcess(1); }
  DWORD done=0, left=app_html_size; const unsigned char *p=app_html;
  while(left){ DWORD chunk=left>65536?65536:left; if(!WriteFile(h,p,chunk,&done,0)||!done) break; p+=done; left-=done; }
  CloseHandle(h);
  make_url(url,file);
  static const LPCWSTR browsers[]={
    L"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe", L"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe",
    L"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe", L"%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe",
    L"%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe", 0 };
  for(int i=0;browsers[i];i++) if(try_browser(browsers[i],url)) ExitProcess(0);
  if((unsigned long)ShellExecuteW(0,L"open",file,0,0,1)<=32){
    MessageBoxW(0,L"Could not open a web browser. Install Microsoft Edge, Chrome or Firefox, or open OpenOSC-Theme-Studio.html manually.",L"OpenOSC Theme Studio",0x10); ExitProcess(2); }
  ExitProcess(0);
}
