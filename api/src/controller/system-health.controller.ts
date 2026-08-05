import { Request, Response } from 'express';
import { HandleErrorTemplate, ResponseTemplate } from '../common/server-respons';
import { SystemHealthService } from '../service/system-health.service';

const getHealth = async (_req: Request, res: Response) => {
    try {
        return ResponseTemplate(res, 200, await SystemHealthService.getHealth());
    } catch (error) {
        return HandleErrorTemplate(res, 500, error);
    }
};

export const SystemHealthController = { getHealth };
