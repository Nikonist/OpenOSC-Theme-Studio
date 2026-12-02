#include "openosc/settings/theme.hpp"
#include <cstdio>
#include <cstring>
#include <vector>
using namespace openosc;
static void dumpDefaults(){
  const char* names[]={"cards","compact","legacy"};
  printf("{");
  for(int p=0;p<3;p++){
    Theme t=Theme::defaults(LayoutPreset(p));
    printf("%s\"%s\":{",p?",":"",names[p]);
    for(int m=0;m<3;m++){
      printf("%s\"%s\":[",m?",":"",ThemeScreenKeys[m]);
      for(unsigned i=0;i<ElementCount;i++){auto&e=t.elements[m][i];
        printf("%s{\"id\":\"%s\",\"x\":%d,\"y\":%d,\"width\":%d,\"height\":%d,\"visible\":%s,\"font\":%d,\"z\":%d,\"color\":%u}",i?",":"",ElementNames[i],e.x,e.y,e.width,e.height,e.visible?"true":"false",e.font,e.zOrder,e.color);}
      printf("]");
    }
    printf("}");
  }
  printf("}\n");
}
int main(int argc,char**argv){
  if(argc>1&&!strcmp(argv[1],"defaults")){dumpDefaults();return 0;}
  // batch: each file arg parsed
  int bad=0;
  for(int i=1;i<argc;i++){
    FILE*f=fopen(argv[i],"rb"); if(!f){puts("NOFILE");return 2;}
    std::vector<char> b(20000); size_t n=fread(b.data(),1,b.size(),f); fclose(f);
    Theme t; bool ok=ThemeParser::parse(b.data(),n,t);
    printf("%s %s (%zu bytes)\n",ok?"OK  ":"FAIL",argv[i],n); if(!ok)bad++;
  }
  return bad?1:0;
}
