import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Matches, Min } from 'class-validator';

export class UpsertBudgetDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({ example: '2026-12' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month must be in YYYY-MM format',
  })
  month: string;

  @ApiProperty({ example: 50000, description: 'Monthly budget limit in cents' })
  @IsInt()
  @Min(1)
  limitCents: number;
}
