#include <cassert>
#include <cmath>
#include <cstdio>
extern "C" int ribbon(const float*,int,float,float,float*,int);
int main(){
    const float xyz[]={0,0,0,10,1,0,10,1,10};
    float result[21]{};
    assert(ribbon(xyz,3,-2,2,result,21)==3);
    assert(result[0]==0 && result[1]==0 && result[2]==-2 && result[5]==2);
    assert(std::abs(result[7]-12)<.001 && std::abs(result[9]+2)<.001);
    assert(std::abs(result[10]-8)<.001 && std::abs(result[12]-2)<.001);
    assert(std::abs(result[20]-20.04987562)<.001 && result[15]==1);
    assert(ribbon(xyz,3,-2,2,result,20)<0);
    const float same[]={0,0,0,0,0,0};
    assert(ribbon(same,2,-1,1,result,21)<0);
    puts("native: corner, offset, elevation, length, bounds and degenerate path OK");
}
