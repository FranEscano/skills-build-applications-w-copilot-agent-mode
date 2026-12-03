import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  const input = _input as Record<string, unknown>;
  if (!input || typeof input !== 'object') throw httpError('Invalid activity');
  const userId = input.userId ?? input.user;
  const teamId = input.teamId ?? input.team;
  const { type, minutes } = input;
  if (!isObjectId(userId) || !isObjectId(teamId)) throw httpError('A valid userId and teamId are required');
  if (typeof type !== 'string' || !type.trim()) throw httpError('A valid activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) throw httpError('Minutes must be positive');
  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);
  if (!user || !team) throw httpError('User or team does not exist');
  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  const input = _input as Record<string, unknown>;
  if (!input || typeof input !== 'object') throw httpError('Invalid team');
  if (typeof input.name !== 'string' || !input.name.trim()) throw httpError('Team name is required');
  if (typeof input.mascot !== 'string' || !input.mascot.trim()) throw httpError('Team mascot is required');
  const rawMembers = Array.isArray(input.members) ? input.members : [];
  const memberIds = rawMembers.filter(isObjectId);
  if (rawMembers.length !== memberIds.length) throw httpError('Invalid team member ID');
  const existingMembers = await User.countDocuments({ _id: { $in: memberIds } });
  if (existingMembers !== memberIds.length) throw httpError('Team member does not exist');
  return Team.create({
    name: input.name.trim(),
    mascot: input.mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));
  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const userEmail = decodeURIComponent(_userEmail);
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError('User not found', 404);
  const recentActivities = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean();
  const recentTypes = recentActivities.map((activity) => activity.type);
  const focus = recentTypes.find((type) => typeof type === 'string' && type.trim()) ?? user.fitnessGoal;
  const matchingFocus = focus === 'run' || focus === 'cycle' ? 'endurance' : focus;
  let workout = await Workout.findOne({ focus: matchingFocus }).lean();
  if (!workout) {
    workout = await Workout.findOne({ focus: user.fitnessGoal }).lean();
  }
  if (!workout) return [];
  const reason = recentTypes.length
    ? `Based on recent ${recentTypes[0]} activity and the user's ${user.fitnessGoal} goal`
    : `Matches the user's ${user.fitnessGoal} goal`;
  return [{ ...workout, reason }];
}

export { User };
