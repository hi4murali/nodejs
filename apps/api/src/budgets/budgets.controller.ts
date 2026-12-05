import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { getCurrentMonthKey } from '@ledgerflow/shared';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator';
import { BudgetsService } from './budgets.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

@ApiTags('budgets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @ApiOperation({ summary: 'Get monthly budgets with live spent progress' })
  @ApiQuery({ name: 'month', required: false, example: '2026-12' })
  findByMonth(
    @CurrentUser() user: AuthenticatedUser,
    @Query('month') month?: string,
  ) {
    return this.budgetsService.findByMonth(
      user.id,
      month || getCurrentMonthKey(),
    );
  }

  @Put()
  @ApiOperation({ summary: 'Create or update a monthly budget for an expense category' })
  upsert(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertBudgetDto,
  ) {
    return this.budgetsService.upsert(user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a monthly budget' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.budgetsService.remove(user.id, id);
  }
}
