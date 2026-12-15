
import {
  BadGatewayException,
  GatewayTimeoutException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { GenerateDescriptionDto } from './dto/generate-description.dto';

describe('AiService', () => {
  let service: AiService;
  let mockConfig: { get: jest.Mock };

  const dto: GenerateDescriptionDto = {
    title: 'Technology Innovation Summit',
    category: 'Technology',
    location: 'Addis Ababa University',
    details: 'A campus event about innovation and technology.',
  };

  beforeEach(() => {
    mockConfig = {
      get: jest.fn((key: string) => {
        if (key === 'OPENAI_API_KEY') return 'test-api-key';
        if (key === 'OPENAI_MODEL') return 'gpt-4.1-mini';
        return undefined;
      }),
    };

    service = new AiService(
      mockConfig as unknown as ConfigService,
    );

    jest.restoreAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects requests when the API key is missing', async () => {
    mockConfig.get.mockReturnValue(undefined);

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('generates an event description successfully', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          output: [
            {
              type: 'message',
              content: [
                {
                  type: 'output_text',
                  text: 'Join us for an exciting technology summit.',
                },
              ],
            },
          ],
        }),
        { status: 200 },
      ),
    );

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: 'Join us for an exciting technology summit.',
    });
  });

  it('handles an AI provider timeout', async () => {
    const timeout = new Error('Request timed out');
    timeout.name = 'TimeoutError';

    jest.spyOn(global, 'fetch').mockRejectedValue(timeout);

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(GatewayTimeoutException);
  });

  it('handles an unavailable AI provider', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('Too many requests', { status: 429 }),
    );

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('handles other AI provider errors', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('Provider error', { status: 500 }),
    );

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(BadGatewayException);
  });

  it('handles invalid provider responses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('not valid JSON', { status: 200 }),
    );

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(BadGatewayException);
  });

  it('rejects an empty AI description', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ output: [] }),
        { status: 200 },
      ),
    );

    await expect(service.generateDescription(dto))
      .rejects.toBeInstanceOf(BadGatewayException);
  });
});
