"""Printing plates for the 3D people. R = light and dark of the photo, evened out per material; G = first cloth, B = second cloth, and hair where both are half."""
import sys, glob, cv2, numpy as np
SRC, OUT = sys.argv[1:3]; N = 2048
HAIR = {'claudia': [(72, 52, 128, 96), (232, 135, 295, 212), (326, 180, 398, 270)]}
for n in ('carla', 'claudia', 'eric'):
    g = lambda k, m=cv2.IMREAD_REDUCED_COLOR_4: cv2.resize(cv2.imread(glob.glob(f'{SRC}/**/rp_{n}_rigged_00*_{k}.jpg', recursive=True)[0], m), (N, N), interpolation=cv2.INTER_AREA)
    d = g('dif'); a, b = [g(k)[..., 0] > 127 for k in ('mask01', 'mask02')]
    for _ in range(3): d = cv2.bilateralFilter(d, 9, 24, 7)
    L = cv2.cvtColor(d, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; hair = np.zeros((N, N), bool); k = N / 420
    Y = cv2.cvtColor(d, cv2.COLOR_BGR2YCrCb).astype(np.float32)
    for x0, y0, x1, y1 in HAIR.get(n, []): hair[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)] = 1
    if n == 'claudia': hair &= ~a & ~b
    else: hair = ~a & ~b & (L < .27) & (Y[..., 1] - Y[..., 2] < 26)
    hair = cv2.morphologyEx(cv2.medianBlur(hair.astype(np.uint8), 9), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0; hair &= ~a & ~b; skin = ~a & ~b & ~hair
    out = L.copy()
    for z, top in ((a, .62), (b, .62), (hair, .55), (skin, .60)):
        if z.sum() > 500: out[z] = L[z] / np.percentile(L[z & (L > .06)], 60) * top
    out = np.clip(out, 0, 1); im = np.dstack([b * 255 + hair * 128, a * 255 + hair * 128, out * 255]).astype(np.uint8)
    cv2.imwrite(f'{OUT}/{n}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 92]); cv2.imwrite(f'{OUT}/{n}_n.webp', g('norm'), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(n, hair.mean().round(3))
