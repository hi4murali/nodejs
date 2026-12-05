import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'demo@ledgerflow.dev' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'DemoPass123!' })
  @IsString()
  @MinLength(1)
  password: string;
}
