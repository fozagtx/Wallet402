"use client";

import { useSolanaAdapters } from "@/components/providers";

/** The Phantom adapter, if the browser has Phantom installed. */
export function usePhantomAdapter() {
  const adapters = useSolanaAdapters();
  return adapters.find((a) => a.meta.label === "Phantom") ?? null;
}

/**
 * The Phantom logo. The injected wallet's own icon when Phantom is installed,
 * the bundled logo from phantom.com when it is not.
 */
export function PhantomLogo({ size = 20 }: { size?: number }) {
  const phantom = usePhantomAdapter();
  const src = phantom?.meta.iconUrl || "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAMAAAAKE/YAAAAAIVBMVEX///////7+/////v/q5/zVz/nAt/Wrn/Orn/Kqn/KrnvLTmKdGAAAEHklEQVR42u1d247rIAwM+FKS///gs1rtCu0hhRBjQ1TPI0rbwYxvlNJtIMLAV8G2JuLmyFBYOF/3X7dwfIrwYNW5hl5Bwqc5e/ietEMcNIOnDK8xPAWGK894yn0SgrvBSggK7xa8Yv42gzcEIwGLFQzBQ5g3yY8M8OA1jCNrY0bgAt+ldsxMkPicNIRI/IX0A2YiA06ClUHidAqiNWshRE41EC5XRGTGN2ivyDiDltmnpJQhoA12+1qZ8qrGhmJulLpBpXWiYQ5CSnfAWpINAmGYsY5qEWNfKIhwEmAOa0xC4IxcIgXb5vDsgFYCAats0gZq9mAQK9IQCUQdIDbzMc0XOY0D2XxtjlykDAmsgvNQ0mga6Wa6YhRxttAHmNt5vj44KYB0NwtZEpWP9GqJOpjb+X9OnB+vjqXdRBtHSfRcqMgnOiAVUYNYz5kHVcbEpKEZBPmeb3FlTKeBiVXOe41zmT/fNzystIvAt4MYV8aaOTFK0iF1xY1UTjcLN1ZIG9cbe57AG9J/32//E4UkaTuIcncmzWcvrnXxCntfdKNuC1LS9psbLUuTOunUgZojVkmHsZulLCw2yzHYWMPSoU/Qe6UZocqYljxIWtcXY/qk8XbfB7WCSZc0C3uoamnanxFBvSMk5nKMWNiPQ5uzCXYSxAqRoOd3tqFL0McA0kFAVCiO+RsfRoJuR7xw3TtJwKMT9qlQDhrmhcmSNDzO0AntxSHHTSeMZc1hB36iockkRNuTjiJDH0mO16goHRYydFxW0ftoSSdTiOmCgaGzpp9raDoRNAgVPV8dcVFDi4nTSOHKSa+vjttW7zXh9LojtA29j1XLNsTSg8xpqmiU52c9RcdeN3wNrDc+oOwQqWMXVNi7ZstCdSq7raHjiD30Y2wjQ8JTYNFQ0vvgfhaf5oXW5T9NI30scKxNEB96pzruTFthQjGooHt/zxFG+CFR+xGui8Ne0tsF4bI254363B8vRLV3nEGD9NGs7KitJjpPsTTtxAHXHs/kOL10OW/cUR615vhKVPh2PW5E1SMH+4+5qDo9Pn1PRvlp9NBPOi8x1iI6n4ZRND4eXbo/ViVfOgqTII0ISWdG1ScyiPgLhDq/raBrOZybk6TNDnStYMJK2n/Zcs4k2pyhZmrGzRS931TiWGmAUvjgxtpQByGrPM7V37kzlSzn64Pe3j9yMCPKM7OCPnDFO3kbSQ6t7NcWWLjGmlF+u4a1L5Jy/IqyJzAVYNoWQ2gYmxmn3U8VepYPiZgTMxPitiTA7wyciliO+N+HWH2cPYLfMuuXw966ZCx+1gIFF8oa98W68/qEHRMR19VJMHiVdfW4+pTAw9YDUVZy0f9n6kPFA5s7j0Wkj/5/hL7/sl58BF8ih5kw5JKCsVKLHiXuiiGUIzqf+A+HFA6G+zZuHAAAAABJRU5ErkJggg==";
  return (
    // eslint-disable-next-line @next/next/no-img-element -- wallet-provided icon, or the bundled Phantom logo
    <img src={src} alt="Phantom" width={size} height={size} className="shrink-0 rounded-[4px]" style={{ width: size, height: size }} />
  );
}
