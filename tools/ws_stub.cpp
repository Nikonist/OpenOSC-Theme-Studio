#include "openosc/settings/json_workspace.hpp"
#include "openosc/settings/theme.hpp"
namespace openosc {
static char textBuf[JsonWorkspace::TextCapacity];
alignas(std::max_align_t) static unsigned char docBuf[JsonWorkspace::DocumentBytes];
alignas(std::max_align_t) static unsigned char themeBuf[3][sizeof(Theme)+64];
static bool tH,dH,thH[3];
bool JsonWorkspace::idle(){return !tH&&!dH&&!thH[0]&&!thH[1]&&!thH[2];}
bool JsonWorkspace::textHeld(){return tH;} bool JsonWorkspace::documentHeld(){return dH;}
bool JsonWorkspace::themeHeld(ThemeSlot s){return thH[unsigned(s)];}
char*JsonWorkspace::acquireText(){if(tH)return nullptr;tH=true;return textBuf;}
void JsonWorkspace::releaseText(){tH=false;}
void*JsonWorkspace::acquireDocument(){if(dH)return nullptr;dH=true;return docBuf;}
void JsonWorkspace::releaseDocument(){dH=false;}
void*JsonWorkspace::acquireTheme(ThemeSlot s){if(thH[unsigned(s)])return nullptr;thH[unsigned(s)]=true;return themeBuf[unsigned(s)];}
void JsonWorkspace::releaseTheme(ThemeSlot s){thH[unsigned(s)]=false;}
}
