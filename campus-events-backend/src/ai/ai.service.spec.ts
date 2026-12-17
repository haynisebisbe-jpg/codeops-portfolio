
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

  const fallbackDescription =
    'Technology Innovation Summit is a Technology event taking place at Addis Ababa University. A campus event about innovation and technology. This event provides an opportunity for participants to explore important ideas, gain useful knowledge, and engage with others who share an interest in the subject.';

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

  it('uses a local fallback when the API key is missing', async () => {
    mockConfig.get.mockReturnValue(undefined);

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });

  it('generates an event description successfully with OpenAI', async () => {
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

  it('uses a local fallback when OpenAI times out', async () => {
    const timeout = new Error('Request timed out');
    timeout.name = 'TimeoutError';

    jest.spyOn(global, 'fetch').mockRejectedValue(timeout);

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });

  it('uses a local fallback when OpenAI returns 429', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('Too many requests', { status: 429 }),
    );

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });

  it('uses a local fallback when OpenAI returns a server error', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('Provider error', { status: 500 }),
    );

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });

  it('uses a local fallback when OpenAI returns invalid JSON', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('not valid JSON', { status: 200 }),
    );

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });

  it('uses a local fallback when OpenAI returns an empty description', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ output: [] }),
        { status: 200 },
      ),
    );

    await expect(service.generateDescription(dto)).resolves.toEqual({
      description: fallbackDescription,
    });
  });
});
