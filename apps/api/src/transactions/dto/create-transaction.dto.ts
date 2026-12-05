import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateTransactionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({ enum: TransactionType, example: TransactionType.EXPENSE })
  @IsEnum(TransactionType)
  type: TransactionType;

  @ApiProperty({ example: 4599, description: 'Positive integer amount in cents' })
  @IsInt()
  @Min(1)
  amountCents: number;

  @ApiProperty({ example: 'Weekly groceries' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  description: string;

  @ApiProperty({ example: '2026-12-05' })
  @IsDateString()
  occurredOn: string;

  @ApiPropertyOptional({ example: 'Bought fresh produce and staples' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
