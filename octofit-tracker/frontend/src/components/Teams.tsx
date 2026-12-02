import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Team = { name: string; mascot?: string; members?: string[] };

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => {
        if (active) setTeams(data.teams);
      })
      .catch(() => {
        if (active) setError('Unable to load teams');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <CapabilityCard title="Teams" description="Manage teams and members.">
      {loading && <p role="status">Loading teams...</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && teams.length === 0 && <p>No teams found.</p>}
      {!loading && !error && teams.length > 0 && (
        <ul>
          {teams.map((team, index) => (
            <li key={`${team.name}-${index}`}>
              {team.name}{team.mascot ? ` - ${team.mascot}` : ''}
              {team.members && team.members.length > 0 ? ` (${team.members.join(', ')})` : ''}
            </li>
          ))}
        </ul>
      )}
    </CapabilityCard>
  );
}
