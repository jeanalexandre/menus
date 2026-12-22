import { ApiProperty } from '@nestjs/swagger';

export class GreetingDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  message: string;
}
