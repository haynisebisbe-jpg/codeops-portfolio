import {
  IsString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

export class GenerateDescriptionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  category: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  location: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  details: string;
}
