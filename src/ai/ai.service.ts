
import { Injectable, Logger } from '@nestjs/common';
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
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly config: ConfigService) {}

  async generateDescription(
    dto: GenerateDescriptionDto,
  ): Promise<{ description: string }> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');

    if (!apiKey) {
      this.logger.warn('OpenAI API key missing. Using local fallback.');
      return { description: this.createFallback(dto) };
    }

    const model =
      this.config.get<string>('OPENAI_MODEL') || 'gpt-4.1-mini';

    try {
      const response = await fetch(
        'https://api.openai.com/v1/responses',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            instructions:
              'You are a professional campus event copywriter. Use only supplied facts. Do not invent dates, speakers, prices, or other details.',
            input: `Write a professional event description using these details:

Title: ${dto.title}
Category: ${dto.category}
Location: ${dto.location}
Additional details: ${dto.details}

Return only the finished event description.`,
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );

      if (!response.ok) {
        this.logger.warn(
          `OpenAI returned HTTP ${response.status}. Using local fallback.`,
        );
        return { description: this.createFallback(dto) };
      }

      const result = (await response.json()) as OpenAIResponse;

      const description = (result.output ?? [])
        .filter((item) => item.type === 'message')
        .flatMap((item) => item.content ?? [])
        .filter((item) => item.type === 'output_text')
        .map((item) => item.text ?? '')
        .join('\n')
        .trim();

      if (!description) {
        this.logger.warn('OpenAI returned no description. Using fallback.');
        return { description: this.createFallback(dto) };
      }

      return { description };
    } catch (error) {
      this.logger.warn(
        `OpenAI request failed. Using local fallback. ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );

      return { description: this.createFallback(dto) };
    }
  }

  private createFallback(dto: GenerateDescriptionDto): string {
    return `${dto.title} is a ${dto.category} event taking place at ${dto.location}. ${dto.details} This event provides an opportunity for participants to explore important ideas, gain useful knowledge, and engage with others who share an interest in the subject.`;
  }
}
