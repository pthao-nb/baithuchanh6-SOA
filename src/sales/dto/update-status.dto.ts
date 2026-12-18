import { IsIn } from 'class-validator';

export class UpdateStatusDto {
  @IsIn(['pending', 'completed', 'cancelled'])
  status: string;
}