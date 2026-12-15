
import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GenerateDescriptionDto } from './dto/generate-description.dto';

interface OpenAIResponse {
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
    }>;
  }>;
  error?: {
    message?: string;
  };
}

@Injectable()
export class AiService {
  constructor(private readonly config: ConfigService) {}

  async generateDescription(
    dto: GenerateDescriptionDto,
  ): Promise<{ description: string }> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException(
        'AI service is not configured',
      );
    }

    const model =
      this.config.get<string>('OPENAI_MODEL') || 'gpt-4.1-mini';

    let response: Response;

    try {
      response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          instructions:
            'You are a professional campus event copywriter. Write engaging, clear, accurate event descriptions. Use only the supplied facts. Do not invent dates, speakers, prices, or other details.',
          input: `Write a professional event description using these details:

Title: ${dto.title}
Category: ${dto.category}
Location: ${dto.location}
Additional details: ${dto.details}

Return only the finished event description.`,
        }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError')
      ) {
        throw new GatewayTimeoutException(
          'The AI service took too long to respond',
        );
      }

      throw new ServiceUnavailableException(
        'The AI service is currently unavailable',
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new ServiceUnavailableException(
          'The AI service is temporarily busy. Try again later.',
        );
      }

      throw new BadGatewayException(
        'The AI provider could not process your request',
      );
    }

    let result: OpenAIResponse;

    try {
      result = (await response.json()) as OpenAIResponse;
    } catch {
      throw new BadGatewayException(
        'The AI provider returned an invalid response',
      );
    }

    const description = (result.output ?? [])
      .filter((item) => item.type === 'message')
      .flatMap((item) => item.content ?? [])
      .filter((item) => item.type === 'output_text')
      .map((item) => item.text ?? '')
      .join('\n')
      .trim();

    if (!description) {
      throw new BadGatewayException(
        'The AI provider returned no description',
      );
    }

    return { description };
  }
}
