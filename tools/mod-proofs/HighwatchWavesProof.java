package adventurechests;

import adventurechests.AdventureDefinition.Cell;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Predicate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HighwatchWavesProof
{
	static final Path FILE = Path.of(System.getenv("HIGHWATCH_DEFINITION"));

	static final class AnyStates implements AdventureDefinition.Resolver<String>
	{
		static String block(String state)
		{
			int bracket = state.indexOf('[');
			return bracket < 0 ? state : state.substring(0, bracket);
		}

		static Map<String, String> properties(String state)
		{
			Map<String, String> out = new LinkedHashMap<>();
			int bracket = state.indexOf('[');
			if (bracket < 0)
			{
				return out;
			}
			for (String pair : state.substring(bracket + 1, state.length() - 1).split(","))
			{
				String[] parts = pair.split("=", 2);
				out.put(parts[0], parts[1]);
			}
			return out;
		}

		public Predicate<String> test(String state)
		{
			Map<String, String> wanted = properties(state);
			String block = block(state);
			return held -> block(held).equals(block) && properties(held).entrySet().containsAll(wanted.entrySet());
		}

		public String carrier(String state)
		{
			return state;
		}

		public String plain(String state)
		{
			return state;
		}

		public boolean inWorld(Cell cell)
		{
			return true;
		}

		public void entity(String id)
		{
		}

		public void sound(String id)
		{
		}
	}

	static final class Fort implements AdventureRules.World<String>
	{
		final Map<Cell, String> blocks = new HashMap<>();
		final List<String> summoned = new ArrayList<>();
		int alive = 0;
		int lag = 0;
		final List<Integer> pending = new ArrayList<>();
		int next = 0;

		public boolean isLoaded(Cell cell)
		{
			return true;
		}

		public String get(Cell cell)
		{
			return this.blocks.getOrDefault(cell, "minecraft:dirt");
		}

		public void set(Cell cell, String state)
		{
			this.blocks.put(cell, state);
		}

		public boolean isChest(String state)
		{
			return state.contains("froglight");
		}

		public Optional<List<AdventureDefinition.Mob>> hostiles()
		{
			List<AdventureDefinition.Mob> list = new ArrayList<>();
			for (int index = 0; index < this.alive; index++)
			{
				list.add(new AdventureDefinition.Mob(index, new Cell(0, 35, 0)));
			}
			return Optional.of(list);
		}

		public void summon(String entity, double x, double y, double z)
		{
			this.summoned.add(entity);
			if (entity.endsWith("zombie") || entity.endsWith("skeleton"))
			{
				if (this.lag == 0)
				{
					this.alive++;
				}
				else
				{
					this.pending.add(1);
				}
			}
		}

		public void playSound(String sound, double x, double y, double z, float volume, float pitch)
		{
		}

		public int eaten()
		{
			return 0;
		}
	}

	static void run(AdventureRules<String> rules, Fort fort, long from, long to)
	{
		for (long tick = from; tick <= to; tick++)
		{
			rules.tick(tick, fort);
			if (tick % 5 == 0 && !fort.pending.isEmpty())
			{
				fort.alive += fort.pending.size();
				fort.pending.clear();
			}
		}
	}

	void siege(int lag) throws Exception
	{
		var definition = AdventureDefinition.parse(Files.readString(FILE), "b6aa9e95-a5d5-5b89-be94-aafeac0b644b", new AnyStates());
		AdventureRules<String> rules = new AdventureRules<>("i", definition);
		Fort fort = new Fort();
		fort.lag = lag;
		Cell chest = new Cell(-1, 35, -5);
		Cell horn = new Cell(1, 35, 7);
		fort.blocks.put(chest, "minecraft:pearlescent_froglight[axis=z]");
		fort.blocks.put(horn, "minecraft:lever[face=floor,facing=south,powered=false]");

		run(rules, fort, 1, 3000);
		assertEquals("minecraft:spruce_planks", fort.get(chest), "covered at the start");
		for (String id : List.of("horn", "towers", "keep", "victory"))
		{
			assertFalse(rules.hasFired(id), id + " before the horn, after more than 240 samples");
		}

		fort.blocks.put(horn, "minecraft:lever[face=floor,facing=south,powered=true]");
		run(rules, fort, 3001, 3100);
		assertTrue(rules.hasFired("horn"));
		assertFalse(rules.hasFired("towers"), "towers while the yard lives");
		assertEquals(4, fort.alive);

		fort.alive = 1;
		run(rules, fort, 3101, 3400);
		assertFalse(rules.hasFired("towers"), "towers with one zombie left");
		fort.alive = 0;
		run(rules, fort, 3401, 3500);
		assertTrue(rules.hasFired("towers"));
		assertFalse(rules.hasFired("keep"), "keep while the towers live");
		assertEquals(6, fort.alive);
		assertEquals("minecraft:dirt", fort.get(new Cell(-1, 35, -3)), "the keep door is still shut");

		fort.alive = 0;
		run(rules, fort, 3501, 3600);
		assertTrue(rules.hasFired("keep"));
		assertFalse(rules.hasFired("victory"), "victory while the keep lives");
		assertEquals(5, fort.alive);
		assertEquals("minecraft:spruce_planks", fort.get(chest));
		assertEquals("minecraft:air", fort.get(new Cell(-1, 35, -3)), "the keep door is open");

		fort.alive = 0;
		run(rules, fort, 3601, 3700);
		assertTrue(rules.hasFired("victory"));
		assertTrue(fort.get(chest).contains("froglight"), "the chest is shown");
		assertEquals(15, fort.summoned.size());
		System.out.println("lag " + lag + ": horn, towers, keep, victory in order; " + fort.summoned.size() + " summoned");
	}

	@Test
	void theWavesComeInOrderWhenTheCountIsImmediate() throws Exception
	{
		this.siege(0);
	}

	@Test
	void theWavesStillComeInOrderWhenTheCountLagsOneSample() throws Exception
	{
		this.siege(1);
	}
}
