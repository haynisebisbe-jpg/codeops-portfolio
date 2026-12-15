
import { Buffer } from 'node:buffer';

interface SharpOptions {
  failOn?: string;
  limitInputPixels?: number;
}

interface ResizeOptions {
  width?: number;
  height?: number;
  fit?: string;
  withoutEnlargement?: boolean;
}

interface MockMetadata {
  format: string;
  width: number;
  height: number;
}

interface MockSharp {
  metadata(): Promise<MockMetadata>;
  rotate(): MockSharp;
  resize(options: ResizeOptions): MockSharp;
  toFormat(format: string): MockSharp;
  toBuffer(): Promise<Buffer>;
}

function sharpMock(
  input: Buffer,
  _options?: SharpOptions,
): MockSharp {
  let outputFormat = 'png';

  const mock: MockSharp = {
    async metadata() {
      const isPng =
        input.length >= 8 &&
        input.subarray(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        );

      const isJpeg =
        input.length >= 3 &&
        input[0] === 0xff &&
        input[1] === 0xd8 &&
        input[2] === 0xff;

      return {
        format: isPng ? 'png' : isJpeg ? 'jpeg' : '',
        width: 1,
        height: 1,
      };
    },

    rotate() {
      return mock;
    },

    resize(_options: ResizeOptions) {
      return mock;
    },

    toFormat(format: string) {
      outputFormat = format;
      return mock;
    },

    async toBuffer() {
      if (outputFormat === 'png') {
        return input;
      }

      return input;
    },
  };

  return mock;
}

export default sharpMock;
