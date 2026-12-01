import { ZodValidationPipe } from '@anatine/zod-nestjs';
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Res, UsePipes } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import type { UpdateUserResDto } from 'shared';
import {
  ActionType,
  ActivitiesDto,
  ChangePasswordDto,
  GetReferrerUsersDto,
  GetUsersDto,
  GetUsersResDto,
  PageQueryDto,
  ResDto,
  ResetPasswordDto,
  RoleType,
  SetDebtLimitDto,
  UpdateUserDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { AccessToken, Auth, ClientIp, UserAgent } from '@/decorators';
import { extractIpLocation } from '@/utils/extract-ip-location';

import { ActionRepository } from '../actions/action.repository';
import { UserDocument } from './user.entity';
import { UserRepository } from './user.repository';
import { UserService } from './user.service';

@Controller('users')
@ApiTags('users')
@UsePipes(ZodValidationPipe)
export class UserController {
  constructor(
    private userService: UserService,
    private actionRepository: ActionRepository,
    private jwtService: JwtService,
    private readonly userRepository: UserRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Accountant, RoleType.Logistics]) // RoleType.SellerManager
  @ApiOperation({
    summary: 'Get users',
  })
  @HttpCode(HttpStatus.OK)
  @ApiCreatedResponse({
    type: GetUsersResDto,
  })
  async getUsers(@AuthUser() user: UserDocument, @Query() getUsersDto: GetUsersDto): Promise<GetUsersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getUsers',
        method: 'GET',
        url: '/users',
        message: 'Get users',
        query: getUsersDto,
      }),
    });

    return await this.userService.getUsers(user, getUsersDto);
  }

  @Post('/update')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Update user',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateUserDto,
  })
  async updateUser(@Body() updateUserDto: UpdateUserDto, @AuthUser() user: UserDocument): Promise<UpdateUserResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateUser',
        method: 'POST',
        url: '/users',
        message: 'Update user',
        userId: user._id,
        body: updateUserDto,
      }),
    });

    return await this.userService.updateUser(updateUserDto, user);
  }

  @Post('/update-by-admin')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.SellerManager])
  @ApiOperation({
    summary: 'Update user by admin',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateUserDto,
  })
  async updateUserByAdmin(@Body() updateUserDto: UpdateUserDto, @AuthUser() user: UserDocument): Promise<boolean> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateUserByEmail',
        method: 'POST',
        url: '/users',
        message: 'Update user by admin',
        userId: user._id,
        body: updateUserDto,
      }),
    });

    return await this.userService.updateUserByAdmin(updateUserDto, user);
  }

  @Post(':userId/reset-password')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Reset password',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResetPasswordDto,
  })
  async resetPassword(
    @Param('userId') userId: string,
    @Body() resetPasswordDto: ResetPasswordDto,
    @ClientIp() ip: string,
    @UserAgent() userAgent: string,
    @AccessToken() accessToken: string,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'resetPassword',
        method: 'GET',
        url: '/users',
        message: 'Reset password',
        body: resetPasswordDto,
      }),
    });

    const userInfo = await this.jwtService.decode(accessToken);
    const ipInfo = await extractIpLocation(ip);

    await this.actionRepository.create({
      userId,
      type: ActionType.ChangePassword,
      userAgent,
      sessionId: userInfo.sessionId,
      active: true,
      ...ipInfo,
    });

    return {
      success: true,
      message: await this.userService.resetPassword(userId, resetPasswordDto, user),
    };
  }

  @Get('actions/:userId')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Get user actions',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getUserActions(@Query() activitiesDto: ActivitiesDto, @Param('userId') userId: string): Promise<ResDto> {
    return {
      success: true,
      data: await this.userService.getActions(activitiesDto, userId),
    };
  }

  @Get('actions')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Get my actions',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getMyActions(@Query() activitiesDto: ActivitiesDto): Promise<ResDto> {
    return {
      success: true,
      data: await this.userService.getAllActions(activitiesDto),
    };
  }

  @Get('logs/:userId')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Get user logs',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getLogs(@Query() pageQueryDto: PageQueryDto, @Param('userId') userId: string): Promise<ResDto> {
    return {
      success: true,
      ...(await this.userService.getLogs(pageQueryDto, userId)),
    };
  }

  @Post('/change-password')
  @Auth()
  @ApiOperation({
    summary: 'Change password',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async changePassword(@Body() changePasswordDto: ChangePasswordDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'changePassword',
        method: 'POST',
        url: '/change-password',
        message: 'Change password',
        userId: user._id,
        body: changePasswordDto,
      }),
    });

    return {
      success: true,
      message: await this.userService.changePassword(changePasswordDto, user),
    };
  }

  @Get('/force-change-password/:userId')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Change password',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async forceChangePassword(@AuthUser() user: UserDocument, @Param('userId') userId: string): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'forceChangePassword',
        method: 'POST',
        url: '/force-change-password',
        message: 'Force change password',
        userId: user._id,
      }),
    });

    await this.userRepository.updateOne({ _id: userId }, { forcePassChange: true });

    return {
      success: true,
    };
  }

  @Post('/set-debt-limit')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Accountant])
  @ApiOperation({
    summary: 'Set Debt Limit',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async setDebtLimit(@Body() setDebtLimitDto: SetDebtLimitDto, @AuthUser() user: UserDocument): Promise<boolean> {
    this.logger.info({
      message: JSON.stringify({
        action: 'setDebtLimit',
        method: 'POST',
        url: '/users/set-debt-limit',
        message: 'Set Debt Limit',
        userId: user._id,
        body: setDebtLimitDto,
      }),
    });

    return await this.userService.setDebtLimit(setDebtLimitDto, user);
  }

  @Get('/referrer-users')
  @Auth([RoleType.Admin, RoleType.Referrer, RoleType.Accountant]) // RoleType.SellerManager
  @ApiOperation({
    summary: 'Get referrer users',
  })
  @HttpCode(HttpStatus.OK)
  @ApiCreatedResponse({
    type: GetUsersResDto,
  })
  async getReferrerUsers(
    @AuthUser() user: UserDocument,
    @Query() getReferrerUsersDto: GetReferrerUsersDto,
  ): Promise<GetUsersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getReferrerUsers',
        method: 'GET',
        url: '/referrer-users',
        message: 'Get referrer users',
        query: getReferrerUsersDto,
      }),
    });

    return await this.userService.getReferrerUsers(user, getReferrerUsersDto);
  }

  @Post('/delete-user-cache')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Delete user cache',
  })
  @HttpCode(HttpStatus.OK)
  @ApiCreatedResponse({
    type: GetUsersResDto,
  })
  async deleteUserCache(@Body() search: string) {
    return { success: true, data: await this.userService.deleteUserCache(search) };
  }

  @Get('export')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Accountant]) // RoleType.SellerManager
  @ApiOperation({
    summary: 'Export all users',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: 'application/octet-stream',
  })
  async export(@Query() getUsersDto: GetUsersDto, @Res() response: FastifyReply): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'export',
        method: 'GET',
        url: '/users/export',
        message: 'Export all users',
      }),
    });

    const fileData = await this.userService.export(getUsersDto);

    void response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    void response.header('Content-Disposition', `attachment; filename=products.xlsx`);

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post(':userId/clear-user-cache')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Clear user cache',
  })
  async clearUserCache(@Param('userId') userId: string) {
    return { success: true, data: await this.userService.clearUserCache(userId) };
  }
}
