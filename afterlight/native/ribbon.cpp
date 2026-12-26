// Macao Afterlight. All offsets are signed to the right of the direction of travel.
namespace {
constexpr int max_points = 8192;
alignas(16) float input[max_points*3], output[max_points*7];
struct Normal { float x,z; };
float square(float x) { return x*x; }
float length(float x, float y, float z) {return __builtin_sqrtf(square(x)+square(y)+square(z));}
bool direction(const float* a, const float* b, Normal& n){
    const float x=b[0]-a[0], z=b[2]-a[2];
    const float m=length(x,0,z);
    if (!(m>.0001f)) return false;
    n={-z/m,x/m};
    return true;
}
}
extern "C" {
float* input_buffer(){return input;}
float* output_buffer(){return output;}
int ribbon(const float* p,int count,float start,float end,float* out,int capacity){
    if(!p || !out || count<2 || count>max_points || capacity<count*7 || !(start<end))return -1;
    Normal before{},after{};
    float s=0;
    if(!direction(p,p+3,before))return -2;
    for(int i=0;i<count;i++){
        const float* center=p+i*3;
        if(i) s+=length(center[0]-center[-3],center[1]-center[-2],center[2]-center[-1]);
        if(i==count-1)after=before;
        else if(!direction(center,center+3,after))return -2;
        const float dot=before.x*after.x+before.z*after.z;
        Normal miter=after;
        if(dot>-.8f){
            const float safe=1+dot<.4f?.4f:1+dot;
            miter={(before.x+after.x)/safe,(before.z+after.z)/safe};
        }
        for(int j=0;j<2;j++){
            const float offset=j?end:start;
            *out++=center[0]+offset*miter.x;
            *out++=center[1];
            *out++=center[2]+offset*miter.z;
        }
        *out++=s;
        before=after;
    }
    return count;
}
}
