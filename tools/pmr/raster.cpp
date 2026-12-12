// Orthographic anatomy renderer. Layers: context, surface, highlighted muscles.
// Orthographic coordinates are measured in pixels, positive Z faces the viewer.
#include <algorithm>
#include <cmath>
#include <vector>
using namespace std;
struct V {
  float x, y, z;
  V operator+(V a) const { return {x + a.x, y + a.y, z + a.z}; }
  V operator-(V a) const { return {x - a.x, y - a.y, z - a.z}; }
  V operator*(float a) const { return {x * a, y * a, z * a}; }
  float dot(V a) const { return x * a.x + y * a.y + z * a.z; }
  V cross(V a) const {
    return {y * a.z - z * a.y, z * a.x - x * a.z, x * a.y - y * a.x};
  }
  V unit() const { return *this * (1.f / sqrtf(dot(*this) + 1e-15f)); }
};
struct Pixel {
  float depth = -1e6;
  V norm{};
  float uv = 0;
  int material = 0;
};
float clamp1(float a) { return min(1.f, max(0.f, a)); }
extern "C" void render(int W, int H, int nv, int nf, V *p, int *tri, int *mat,
                       float *uv, float activation, float skin,
                       unsigned char *dst) {
  vector<V> normals(nv);
  int N = W * H;
  vector<Pixel> pixels(3 * N);
  for (int k = 0; k < 3 * nf; k += 3) {
    int i = tri[k], j = tri[k + 1], l = tri[k + 2];
    V n = (p[j] - p[i]).cross(p[l] - p[i]).unit();
    for (int a : {i, j, l})
      normals[a] = normals[a] + n;
  }
  for (auto &n : normals)
    n = n.unit();
  for (int k = 0; k < 3 * nf; k += 3) {
    int i = tri[k], j = tri[k + 1], l = tri[k + 2], m = mat[i];
    V a = p[i], b = p[j], c = p[l], u = b - a, v = c - a;
    float det = u.x * v.y - u.y * v.x;
    if (fabs(det) < 1e-6)
      continue;
    int x0 = max(0, (int)ceilf(min({a.x, b.x, c.x}))),
        x1 = min(W - 1, (int)floorf(max({a.x, b.x, c.x})));
    int y0 = max(0, (int)ceilf(min({a.y, b.y, c.y}))),
        y1 = min(H - 1, (int)floorf(max({a.y, b.y, c.y})));
    int off = (m == 3 || m == 10 ? 2 : m >= 4 ? 1 : 0) * N;
    for (int y = y0; y <= y1; y++)
      for (int x = x0; x <= x1; x++) {
        float r = ((x - a.x) * v.y - (y - a.y) * v.x) / det,
              s = ((y - a.y) * u.x - (x - a.x) * u.y) / det, t = 1 - r - s;
        if (r < -.00001 || s < -.00001 || t < -.00001)
          continue;
        float z = a.z + u.z * r + v.z * s;
        Pixel &pix = pixels[off + y * W + x];
        if (z <= pix.depth)
          continue;
        V n = (normals[i] * t + normals[j] * r + normals[l] * s).unit();
        if (n.z < 0)
          n = n * (-1);
        pix = {z, n, uv[i] * t + uv[j] * r + uv[l] * s, m};
      }
  }
  const int S = 32;
  int dx[S], dy[S];
  for (int j = 0; j < S; j++) {
    float d = 2 + H * .063f * (j + 1) * (j + 1) / (S * S);
    dx[j] = roundf(cosf(j * 2.4) * d);
    dy[j] = roundf(sinf(j * 2.4) * d);
  }
  for (int y = 0; y < H; y++)
    for (int x = 0; x < W; x++) {
      int i = y * W + x;
      auto shade = [&](int layer) {
        auto *buf = pixels.data() + layer * N;
        auto &a = buf[i];
        V n = a.norm;
        float oc = 0;
        for (int j = 0; j < S; j++) {
          int xx = x + dx[j], yy = y + dy[j];
          if ((unsigned)xx >= (unsigned)W || (unsigned)yy >= (unsigned)H)
            continue;
          float dz = buf[yy * W + xx].depth - a.depth;
          if (fabs(dz) > H * .14f)
            continue;
          V d = {(float)dx[j], (float)dy[j], dz};
          oc += max(0.f, n.dot(d.unit()) - .10f) * (1 - fabs(dz) / (H * .14f));
        }
        float light = n.dot({-.42, -.56, .71});
        float diffuse = .69f + .34f * light + .19f * powf(1 - n.z, 3);
        float spec = powf(clamp1(n.dot({-.23, -.31, .922})), 22) * 29;
        float fiber = .055f * sinf(a.uv) + .035f * sinf(2.4f * a.uv) +
                      .02f * sinf(6.78f * a.uv);
        V color;
        switch (a.material) {
        case 1:
          color = {251, 238, 206};
          break;
        case 2:
          color = {204, 155, 130};
          diffuse += fiber * .65;
          break;
        case 10:
        case 3:
          color =
              V{201, 97, 59} * (1 - activation) + V{225, 57, 29} * activation;
          diffuse += fiber * .78;
          spec *= .75;
          break;
        case 9:
          color = {156, 180, 176};
          break;
        case 11:
          color = {252, 216, 176};
          if (a.uv > .5 && a.uv < 5.1) {
            switch ((int)roundf(a.uv)) {
            case 1:
              color = {248, 243, 227};
              break;
            case 2:
              color = {102, 74, 54};
              break;
            case 3:
              color = {62, 40, 33};
              break;
            case 4:
              color = {255, 255, 255};
              break;
            case 5:
              color = {193, 113, 91};
              break;
            }
          }
          break;
        case 5:
          color = {87, 65, 54};
          break;
        case 6:
          color = {255, 248, 231};
          break;
        case 7:
          color = {42, 66, 60};
          break;
        case 8:
          color = {177, 102, 87};
          break;
        default:
          color = {252, 216, 176};
        }
        return (color * diffuse + V{spec, spec, spec}) *
               (1 - .86f * clamp1(oc * 1.85f / S));
      };
      auto &body = pixels[i], &surface = pixels[i + N],
           &target = pixels[i + N * 2];
      if (!body.material && !surface.material && !target.material)
        continue;
      V c = body.material ? shade(0) : V{232, 210, 186};
      if (surface.material) {
        float k = !body.material || surface.material > 4 ? 1 : skin;
        if (surface.material == 9 && body.material)
          k = 0;
        c = c * (1 - k) + shade(1) * k;
      }
      if (target.material) {
        float depth = max(body.depth, surface.depth) - target.depth;
        float k = 1 - clamp1(depth / H) * .3f;
        if (surface.material == 11 && surface.uv > .5)
          k = 0;
        if (target.material == 10 && body.material == 1 &&
            body.depth > target.depth)
          k = .28f;
        c = c * (1 - k) + shade(2) * k;
      }
      dst[i * 4] = clamp1(c.x / 255) * 255;
      dst[i * 4 + 1] = clamp1(c.y / 255) * 255;
      dst[i * 4 + 2] = clamp1(c.z / 255) * 255;
      dst[i * 4 + 3] = 255;
    }
}
